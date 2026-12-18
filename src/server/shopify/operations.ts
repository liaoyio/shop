import { createCartServerHandlers, getCartId, type CartGetData } from '@shopify/hydrogen'
import { CART_FRAGMENT } from '@/graphql/cart'
import { defaultLocale, mock, mockCatalog } from '@/lib/config'
import { customer } from './customer'
import { localized, market } from './market'
import { getRequestContext, HttpError } from '@/server/request'
import { cookie } from './session'
import { routes, storefront } from './storefront'
import type { ShopQuery } from '@/lib/shopify/functions'

// 只允许客户端调用 src/graphql 目录中已声明的操作，服务端专用查询留在 src/server。
const documents = { storefront: new Set<string>(), customer: new Set<string>() }
const sources = import.meta.glob<string>('@/graphql/*.ts', { eager: true, query: '?raw', import: 'default' })
for (const [file, source] of Object.entries(sources)) {
  const isCustomer = file.endsWith('/customer.ts')
  for (const [, text] of source.matchAll(/\x60(\s*#graphql\b[^\x60]+)\x60/g)) {
    if (!text || text.includes('${') || !/\b(?:query|mutation)\s+\w+/.test(text)) continue
    if (isCustomer) documents.customer.add(text.trim())
    else if (!/\bmutation\s+\w+/.test(text)) documents.storefront.add(text.trim())
  }
}

export async function runQuery(input: ShopQuery, api: keyof typeof documents) {
  if (typeof input?.query !== 'string' || !documents[api].has(input.query.trim())) {
    throw new HttpError(400, 'Unknown operation')
  }
  const { query, ...options } = input
  return api === 'customer' ? customer.query(query, options) : storefront.query(query, options)
}

export async function readCart(locale: string): Promise<CartGetData> {
  const { request, shared, customer } = getRequestContext()
  if (shared || (!cookie(request, 'cart') && localized(new URL(request.url).pathname).path !== '/cart')) return { cart: null }
  const storefrontClient = await storefront.client(locale)
  const { requestContext } = storefrontClient
  const account = !import.meta.env.DEV && customer.hasSession ? await customer.account() : undefined
  if (account) {
    const handlers = createCartServerHandlers({ fragment: CART_FRAGMENT, customerSession: account.customerSession })
    return (await handlers.get({ requestContext, storefrontClient, sessionManager: account.manager })).data
  }
  return (await createCartServerHandlers({ fragment: CART_FRAGMENT }).get({ storefrontClient })).data
}

export async function scripts(locale: string) {
  const { env, storefront } = getRequestContext()
  const shop = await storefront.shopInfo(locale).catch(() => null)
  const shopId = env.PUBLIC_SHOP_ID || shop?.shop?.id
  const storefrontId = env.PUBLIC_STOREFRONT_ID
  return {
    shop: {
      shopId: String(shopId || '0'),
      storefrontId: shopId ? storefrontId || '0' : '',
      myshopifyDomain: mock ? (mockCatalog || 'mock') + '.myshopify.com' : storefront.store
    },
    i18n: {
      ...market(locale), pathPrefix: locale === defaultLocale ? '' : '/' + locale,
      currency: shop?.localization?.country?.currency?.isoCode as string | undefined
    },
    shopifyAnalytics: !!shopId,
    analytics: { channel: storefrontId ? 'hydrogen' as const : 'headless' as const },
    consent: { mode: 'default-banner' as const },
    routes
  }
}

export async function changeCountry(locale: string, countryCode: string) {
  const { shared, request } = getRequestContext()
  if (shared || market(locale).country !== countryCode) throw new HttpError(400, 'Invalid market')
  const cartId = getCartId(request)
  if (!cartId) return { updated: false }
  const { data } = await storefront.query(`#graphql
    mutation UpdateCartCountry($cartId: ID!, $countryCode: CountryCode!) {
      cartBuyerIdentityUpdate(cartId: $cartId, buyerIdentity: { countryCode: $countryCode }) {
        cart { id }
        userErrors { message }
      }
    }
  `, { locale, variables: { cartId, countryCode } })
  return { updated: !!data?.cartBuyerIdentityUpdate?.cart && !data.cartBuyerIdentityUpdate.userErrors.length }
}
