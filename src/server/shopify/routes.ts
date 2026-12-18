import {
  createCartServerHandlers, createCartCookie, createPredictiveSearchServerHandlers, getCartId, gql, handleShopifyRoutes
} from '@shopify/hydrogen'
import { createCustomerAccountServerHandlers } from '@shopify/hydrogen/customer-account'
import { withQuery, parseQuery } from 'ufo'
import { z } from 'zod'
import { CART_FRAGMENT } from '@/graphql/cart'
import { PREDICTIVE_SEARCH_COLLECTION_FRAGMENT } from '@/graphql/search'
import { mock } from '@/lib/config'
import { localized, market } from './market'
import { assertOrigin, getRequestContext, HttpError } from '@/server/request'
import { routes, shopifyHeaders, storefront } from './storefront'
import type { RequestContext } from '@/server/context'

const customerBody = z.object({
  query: z.string(), variables: z.record(z.string(), z.unknown()).optional(), operationName: z.string().nullish()
})

const ajaxCart = /^\/cart(?:\.(?:js|json)|\/(?:add|update|change|clear)(?:\.(?:js|json))?)$/i
const cart = createCartServerHandlers({ fragment: CART_FRAGMENT, rateLimitHandling: 'response' })
const predictive = createPredictiveSearchServerHandlers({
  fragments: { collection: gql(PREDICTIVE_SEARCH_COLLECTION_FRAGMENT) },
  rateLimitHandling: 'response'
})

export async function customerApi(version: string) {
  const { request, customer } = getRequestContext()
  if (!/^(?:unstable|20\d\d-(?:01|04|07|10))$/.test(version)) throw new HttpError(404, 'Not found')
  assertOrigin(request)
  if (!customer.enabled) throw new HttpError(404, 'Not found')
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    throw new HttpError(415, 'Unsupported Media Type')
  }
  const body = customerBody.safeParse(await request.json().catch(() => null))
  if (!body.success) throw new HttpError(400, 'Invalid query')
  const accessToken = await customer.accessToken()
  // The legacy endpoint also accepts operationName and the unstable API version.
  // Only the authenticated session's token goes to the fixed Shopify API origin.
  const { shopId } = await customer.account()
  const upstream = await fetch(`https://shopify.com/${shopId}/account/customer/api/${version}/graphql`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: accessToken, Origin: storefront.site },
    body: JSON.stringify(body.data), redirect: 'manual', cache: 'no-store',
    signal: AbortSignal.any([request.signal, AbortSignal.timeout(30000)])
  })
  if (!upstream.ok) throw new HttpError(upstream.status >= 400 ? upstream.status : 502, 'Customer request failed')
  return Response.json(await upstream.json())
}

// 仅转发 Hydrogen 提供的兼容地址与跨页面重定向。商店自己的 HTTP 接口在 routes 下声明。
export async function shopify(context: RequestContext) {
  const { request, customer } = context
  const url = new URL(request.url)
  const path = localized(url.pathname).path
  const read = request.method === 'GET' || request.method === 'HEAD'
  const account = /^\/account\/(?:login|authorize|logout|refresh|widget-data)$/.test(path)
  if (account && !customer.enabled) throw new HttpError(404, 'Not found')
  if ((ajaxCart.test(path) || account || path.endsWith('/graphql.json')) && !read) assertOrigin(request)

  if (!account && !ajaxCart.test(path) && !(
    /^\/api\/(?:(?:unstable|2\d{3}-\d{2})\/graphql\.json|(?:ucp\/)?mcp)$/.test(path)
    || /^\/(?:cart\/\d+:\d+(?:,\d+:\d+)*|buy\/[^/]+)$/.test(path)
    || /^\/\.well-known\/(?:ucp|apple-developer-merchantid-domain-association|shopify\/fec\/produce)$/.test(path)
    || (path === '/__shopify/api/collect' && request.method === 'POST')
    || (read && url.searchParams.has('variant') && /^\/(?:collections\/[^/]+\/)?products\//.test(path))
  )) return null

  return forward(context, account)
}

export async function shopifyEndpoint(mode?: 'cart') {
  const context = getRequestContext()
  const { request, customer } = context
  if (mode === 'cart' && request.method === 'POST') assertOrigin(request)
  // Hydrogen 的购物车和搜索不识别 HEAD。按 GET 读取，Start 在响应送出前移除正文。
  const method = request.method === 'HEAD' ? 'GET' : request.method
  const response = await forward(context, mode === 'cart' && customer.hasSession, method)
  if (!response) throw new HttpError(404, 'Not found')
  return response
}

async function forward({ request, env, storefront, customer }: RequestContext, account: boolean, method = request.method) {
  const storefrontClient = await storefront.client()
  const headers = shopifyHeaders(request)
  const token = !mock && env.PUBLIC_STOREFRONT_API_TOKEN
  if (token && !headers.has('X-Shopify-Storefront-Access-Token')) headers.set('X-Shopify-Storefront-Access-Token', token)
  const options = {
    request: new Request(request, { headers, method }),
    storefrontClient, requestContext: storefrontClient.requestContext,
    routeTemplates: routes, rateLimitHandling: 'response' as const
  }
  if (account) {
    const { customerSession, manager } = await customer.account()
    const redirects = { defaultPostLoginRedirectPathname: '/', loginFailedRedirectPath: '/?login=failed' }
    // Hydrogen 2026.10.4's development and customer-account builds use different
    // cart synchronization symbols. Keep local OAuth functional without linking the cart.
    if (import.meta.env.DEV) {
      const accounts = createCustomerAccountServerHandlers({ customerSession, ...redirects })
      return handleShopifyRoutes({ ...options, handlers: [cart, accounts], sessionManager: manager })
    }
    const cartServerHandlers = createCartServerHandlers({ fragment: CART_FRAGMENT, customerSession, rateLimitHandling: 'response' })
    const accounts = createCustomerAccountServerHandlers({ customerSession, cartServerHandlers, ...redirects })
    return handleShopifyRoutes({ ...options, handlers: [cartServerHandlers, accounts], sessionManager: manager })
  }
  return handleShopifyRoutes({ ...options, handlers: [cart, predictive] })
}

export async function discount(code: string) {
  const { request, storefront } = getRequestContext()
  const url = new URL(request.url)
  const { redirect, return_to, ...query } = parseQuery(url.search)
  const target = URL.parse(String(redirect ?? return_to ?? '/'), url.origin)
  const location = withQuery(target?.origin === url.origin && !target.pathname.startsWith('//') ? target.pathname + target.search : '/', query)
  if (request.method === 'HEAD') return new Response(null, { status: 303, headers: { location } })
  const cartId = getCartId({ cookie: request.headers.get('cookie') ?? undefined })
  const discountCodes = [code]
  const updated = cartId ? (await storefront.query(`#graphql
    mutation ApplyDiscountCode($cartId: ID!, $discountCodes: [String!]!) {
      cartDiscountCodesUpdate(cartId: $cartId, discountCodes: $discountCodes) { cart { id } }
    }
  `, { variables: { cartId, discountCodes } })).data?.cartDiscountCodesUpdate?.cart : undefined
  const result = updated ?? (await storefront.query(`#graphql
    mutation CreateDiscountedCart($discountCodes: [String!]!, $country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
      cartCreate(input: { discountCodes: $discountCodes, buyerIdentity: { countryCode: $country } }) { cart { id } }
    }
  `, { variables: { discountCodes, ...market(storefront.locale) } })).data?.cartCreate?.cart
  const headers = new Headers({ location })
  if (result?.id && result.id !== cartId) headers.append('set-cookie', createCartCookie(result.id))
  return new Response(null, { status: 303, headers })
}
