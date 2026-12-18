import { createRootRoute, HeadContent, Outlet, Scripts, useLocation, useRouter } from '@tanstack/react-router'
import { LocaleProvider, ShopifyScripts, type ShopifyScriptsProps } from '@shopify/hydrogen/react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ShopContext, createAssistantStore } from '@/hooks/shop'
import { contextFor } from '@/lib/shop'
import { errorProducts } from '@/lib/not-found'
import { resolvePath } from '@/lib/urls'
import { loadLayout, type LayoutData } from '@/loaders/layout'
import { Missing } from '@/components/app/Missing'
import { CartRoot } from '@/components/cart/Root'
import { Shell } from '@/components/app/Shell'
import { defaultLocale } from '@/lib/config'
import css from '@/styles.css?url'

let clientLayout: LayoutData | undefined
export const Route = createRootRoute({
  beforeLoad: async ({ params, matches }) => {
    const { locale = defaultLocale }: { locale?: string } = params
    const layout = !import.meta.env.SSR && clientLayout?.locale === locale ? clientLayout : await loadLayout({ data: locale })
    const fallback = matches.some(match => match._notFound) ? await errorProducts(locale) : undefined
    return { locale, layout, fallback }
  },
  head: () => ({
    meta: [{ charSet: 'utf-8' }, { name: 'viewport', content: 'width=device-width, initial-scale=1' }],
    links: [
      { rel: 'stylesheet', href: css },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      { rel: 'preconnect', href: 'https://cdn.shopify.com' }
    ]
  }),
  shellComponent: Document,
  component: Store,
  notFoundComponent: Missing
})

function Document({ children }: { children: ReactNode }) {
  const locale = useLocation({ select: location => resolvePath(location.pathname).locale })
  return <html lang={new Intl.Locale(locale).toString()} dir="ltr"><head><HeadContent/></head><body>{children}<Scripts/></body></html>
}

function Store() {
  const { layout } = Route.useRouteContext()
  const { pathname, searchStr } = useLocation()
  const [assistant] = useState(createAssistantStore)
  const router = useRouter()
  const cart = useMemo(() => layout.initial && JSON.parse(layout.initial.cartJson), [layout.initial])
  const shop = useMemo(() => ({
    ...contextFor(layout, pathname, searchStr), assistant
  }), [pathname, searchStr, layout, assistant])

  useEffect(() => {
    clientLayout = layout.initial ? { ...layout, initial: undefined } : layout
    document.cookie = 'market=' + shop.locale + '; Path=/; Max-Age=31536000; SameSite=Lax'
  }, [layout, shop.locale])

  useEffect(() => {
    // 从浏览器前进后退缓存恢复时，原来的账户或购物车可能已经失效。
    function restore(event: PageTransitionEvent) {
      if (event.persisted) location.reload()
    }
    window.addEventListener('pageshow', restore)
    return () => window.removeEventListener('pageshow', restore)
  }, [])

  return <ShopContext.Provider value={shop}>
    <LocaleProvider key={layout.locale} locale={layout.config.i18n}>
      <ShopifyScripts {...layout.config as ShopifyScriptsProps} navigate={async href => {
        const url = new URL(href, window.location.href)
        if (url.origin !== window.location.origin || resolvePath(url.pathname).locale !== shop.locale) window.location.assign(url)
        else await router.navigate({ href: url.pathname + url.search + url.hash })
      }}/>
      <CartRoot initialData={cart}>
        <Shell layout={layout}><Outlet/></Shell>
      </CartRoot>
    </LocaleProvider>
  </ShopContext.Provider>
}
