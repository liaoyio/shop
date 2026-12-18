import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { AllLocalizations } from '@/graphql/localization'
import { GetNavigation } from '@/graphql/menu'
import { POLICIES_QUERY } from '@/graphql/policy'
import { flattenPolicies } from '@/lib/shopify/policy'
import { siteUrl } from '@/lib/config'
import type { MenuItem } from '@/lib/shop'
import { getRequestContext } from '@/server/request'
import { customer } from '@/server/shopify/customer'
import { storefront } from '@/server/shopify/storefront'
import { readCart, scripts } from '@/server/shopify/operations'

function itemFor(raw: any, host: string): MenuItem {
  const r = raw.resource
  const resource = r && ({
    Collection: '/collections/', Product: '/products/', Page: '/pages/',
    Blog: '/blogs/', Article: '/blogs/' + r.blog?.handle + '/'
  } as Record<string, string>)[r.__typename]
  const parsed = raw.url && URL.parse(raw.url, 'https://' + host)
  const local = parsed && (parsed.host === host || parsed.hostname.endsWith('.myshopify.com'))
  const href = resource ? resource + r.handle : local && !raw.url.startsWith('#')
    ? (parsed.pathname.replace(/^\/[a-z]{2}(?:-[a-z]{2})?(?=\/|$)/i, '') || '/') + parsed.search + parsed.hash : ''
  const [, section, handle, child] = href.split(/[/?#]/)
  let kind: MenuItem['kind'] = 'link'
  if (section === 'collections' && !child) kind = !handle ? 'collections' : handle === 'all' ? 'products' : 'collection'
  if (section === 'blogs' && handle && !child) kind = 'blog'
  const external = /^(https?:\/\/|mailto:|tel:|#)/i.test(raw.url) ? raw.url : '#'
  return {
    label: raw.title, kind, handle,
    to: kind === 'collections' ? '/collections/all' : href || external,
    children: (raw.items ?? []).map((v: any) => itemFor(v, host))
  }
}

export type Country = { isoCode: string, name: string, currency: { isoCode: string, symbol: string } }

async function initialVisitor(locale: string) {
  const { shared, request } = getRequestContext()
  // 只有私有页面的首屏需要个人数据。站内导航沿用浏览器里的购物车和登录状态。
  if (shared || request.method !== 'GET') return
  const [cart, session] = await Promise.all([readCart(locale), customer.session(locale)])
  return { cartJson: JSON.stringify(cart), session }
}

export const loadLayout = createServerFn({ method: 'POST' })
  .validator(z.string())
  .handler(async ({ data: locale }) => {
    const api = storefront.forMarket(locale)
    const query = (source: string, handle?: string) => api.query(source, {
      variables: handle ? { handle } : undefined, cache: 'long'
    })
    async function navigation(handle: string): Promise<MenuItem[]> {
      const { data } = await query(GetNavigation, handle)
      return (data.menu?.items ?? []).map((item: unknown) => itemFor(item, data.shop.primaryDomain.host))
    }
    async function footerLinks() {
      const items = await navigation('footer')
      if (items.length) return items.map(({ label, to }) => ({ label, to }))
      const { data } = await query(POLICIES_QUERY)
      return flattenPolicies<{ title: string, handle: string }>(data.shop)
        .map(policy => ({ label: policy.title, to: '/policies/' + policy.handle }))
    }
    const [menu, footer, localizations, config, initial] = await Promise.all([
      navigation('main-menu'), footerLinks(), query(AllLocalizations), scripts(locale), initialVisitor(locale)
    ])
    return {
      menu, footer, config, locale, origin: siteUrl || storefront.site, initial,
      countries: localizations.data.localization.availableCountries as Country[]
    }
  })

export type LayoutData = Awaited<ReturnType<typeof loadLayout>>
