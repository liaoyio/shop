import {
  Cache, createShopifyRequestContext, createStorefrontClient, defineShopifyI18n,
  type ShopifyI18n, type StorefrontClient
} from '@shopify/hydrogen'
import { compose } from '@/graphql/compose'
import type { Bindings, WaitUntil } from '@/server/context'
import type { ShopQuery } from '@/lib/shopify/functions'
import { defaultLocale, markets, mock, mockCatalog } from '@/lib/config'
import { locales, localized, market } from './market'
import { getRequestContext, HttpError } from '@/server/request'
import { cookie } from './session'

type QueryOptions = Omit<ShopQuery, 'query'>

export const routes = { productInCollection: '/products/:productHandle' } as const
const i18n: ShopifyI18n = defineShopifyI18n({
  defaultLocale: market(defaultLocale),
  routing: markets.length < 2 ? undefined : {
    type: 'pathname',
    locales: markets.filter(m => m.code !== defaultLocale).map(m => ({ ...market(m.code), pathSegment: m.code }))
  }
})

function requestLocale(request: Request) {
  const path = new URL(request.url).pathname
  // 购物车和搜索建议有市场路由。无前缀表示默认市场，不能跟随其他标签页写入的 Cookie。
  if (/^\/api\/(cart|predictive-search)\/?$/.test(path)) return defaultLocale
  const code = cookie(request, 'market')
  if (code && locales.has(code) && /^\/(?:api\/|_serverFn\/|discount\/|account\/login$)/.test(path)) return code
  return localized(path).code
}

// 仅向 Shopify 转发该请求需要的 Cookie，移除本站会话及网关凭据。
export function shopifyHeaders(request: Request) {
  const headers = new Headers(request.headers)
  for (const key of [...headers.keys()]) {
    if (/^(?:shopify-storefront-(?:private-token|buyer-ip)|cf-access-|x-(?:forwarded-client-cert|forwarded-access-token|vercel-|nf-|amzn-oidc-|ms-|goog-|auth-request-|pomerium-|turnstile-|shopify-storefront-private-token)|proxy-authorization)/i.test(key)) headers.delete(key)
  }
  if (new URL(request.url).pathname !== '/api/ucp/mcp') headers.delete('authorization')
  const cookies = headers.get('cookie')?.split(/;\s*/).filter(c => /^(?:_shopify_\w+|_tracking_consent|cart)=/.test(c))
  if (cookies?.length) headers.set('cookie', cookies.join('; '))
  else headers.delete('cookie')
  return headers
}

export function createRequestStorefront(request: Request, env: Bindings, waitUntil: WaitUntil, shared: boolean) {
  const locale = requestLocale(request)
  const site = new URL(request.url).origin
  const domain = mock
    ? (mockCatalog ? mockCatalog + '.mock.shop' : 'mock.shop')
    : (env.PUBLIC_STORE_DOMAIN || '').replace(/^https?:\/\//, '').replace(/\/$/, '')
  if (!domain || !/^[\w.-]+$/.test(domain)) throw new Error('Invalid storefront domain')
  const store = domain.includes('.') ? domain : domain + '.myshopify.com'
  const privateRequest = cookie(request, '__Host-session') || cookie(request, 'cart')
    || request.headers.has('authorization') || request.headers.has('shopify-storefront-consent-management')
  const cache = privateRequest || typeof caches === 'undefined' ? Promise.resolve(undefined)
    : caches.open(['shop-v1', env.ENVIRONMENT, site, store, env.PUBLIC_STOREFRONT_ID].join(':')).catch(() => undefined)
  const clients = new Map<string, Promise<StorefrontClient>>()
  const info = new Map<string, ReturnType<typeof loadInfo>>()

  async function createClient(code: string): Promise<StorefrontClient> {
    const buyerIp = request.headers.get('cf-connecting-ip')
    const input = {
      i18n, locale: market(code),
      request: new Request(request.url, { headers: shopifyHeaders(request), method: request.method, signal: request.signal })
    }
    const config = {
      storeDomain: store, apiVersion: '2026-10' as const,
      storefrontId: mock ? undefined : env.PUBLIC_STOREFRONT_ID || undefined,
      cache: await cache,
      waitUntil
    }
    const privateStorefrontToken = !mock && env.PRIVATE_STOREFRONT_API_TOKEN
    if (privateStorefrontToken && buyerIp) {
      return createStorefrontClient({
        requestContext: createShopifyRequestContext({ ...input, buyerIp }), type: 'private',
        config: { ...config, privateStorefrontToken }
      })
    }
    const requestContext = createShopifyRequestContext(input)
    return privateStorefrontToken
      ? createStorefrontClient({ type: 'private_no_buyer_context', requestContext, config: { ...config, privateStorefrontToken } })
      : createStorefrontClient({ type: 'public', requestContext, config: { ...config, publicStorefrontToken: mock ? undefined : env.PUBLIC_STOREFRONT_API_TOKEN || undefined } })
  }

  function client(code = locale) {
    if (!clients.has(code)) clients.set(code, createClient(code))
    return clients.get(code)!
  }

  async function query(source: string, options: QueryOptions = {}): Promise<{ data: any, errors?: any[] }> {
    const api = await client(options.locale)
    const strategy = options.cache && options.cache !== 'none' && await cache ? Cache[options.cache]() : undefined
    const result = await api.graphql(compose(source) as any, { variables: options.variables ?? {}, cache: strategy } as any)
    if (!result.data && result.errors?.length && shared) throw new HttpError(502, 'Storefront query failed')
    return { data: result.data, ...(result.errors?.length && { errors: result.errors }) }
  }

  function forMarket(code: string) {
    market(code)
    return {
      query: (source: string, options?: Omit<QueryOptions, 'locale'>) => query(source, { ...options, locale: code }),
    }
  }

  async function loadInfo(code: string) {
    const { data } = await query(`#graphql
      query ShopifyShopContext($country: CountryCode, $language: LanguageCode)
      @inContext(country: $country, language: $language) {
        shop { id }
        localization { country { currency { isoCode } } }
      }`, { locale: code, cache: 'long' })
    return data
  }

  function shopInfo(code = locale) {
    if (!info.has(code)) info.set(code, loadInfo(code))
    return info.get(code)!
  }

  async function applyResponseHeaders(headers: Headers, status: number) {
    for (const pending of clients.values()) {
      const api = await pending.catch(() => undefined)
      api?.requestContext.applyResponseHeaders(headers, status)
    }
  }

  return { locale, store, site, cache, client, query, forMarket, shopInfo, applyResponseHeaders }
}

export type RequestStorefront = ReturnType<typeof createRequestStorefront>

// 只在调用时读取当前请求，模块本身不持有任何用户的客户端。
export const storefront = {
  get site() { return getRequestContext().storefront.site },
  query: (source: string, options?: QueryOptions) => getRequestContext().storefront.query(source, options),
  forMarket: (locale: string) => getRequestContext().storefront.forMarket(locale),
  client: (locale?: string) => getRequestContext().storefront.client(locale),
  shopInfo: (locale?: string) => getRequestContext().storefront.shopInfo(locale),
}
