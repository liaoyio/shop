import { afterEach, expect, it, vi } from 'vitest'
import { FetchAccountCustomer } from '@/graphql/customer'
import worker from '@/server'
import { customer } from '@/server/shopify/customer'
import { sessionManager } from '@/server/shopify/session'
import { shopifyHeaders, storefront } from '@/server/shopify/storefront'
import { createRequestContext, type RequestContext } from '@/server/context'
import { runQuery } from '@/server/shopify/operations'
import { shopify } from '@/server/shopify/routes'
import { finish } from '@/server/http'
import { inRequest } from './request'

vi.mock('@tanstack/react-start', () => import('./request'))
vi.mock('cloudflare:workers', () => ({ WorkerEntrypoint: class {} }))
vi.mock('@tanstack/react-start/server-entry', () => ({
  default: {
    async fetch(request: Request, { context }: { context: RequestContext }) {
      const { isLoggedIn } = await context.customer.session()
      const hasCookie = request.headers.has('cookie') || context.request.headers.has('cookie')
      return Response.json({ hasCookie, locale: context.storefront.locale, isLoggedIn })
    }
  }
}))
vi.mock('@/lib/config', () => ({
  defaultLocale: 'en-ca', mock: false, accountEnabled: true,
  markets: [{ code: 'en-ca', country: 'CA', language: 'EN' }, { code: 'de-de', country: 'DE', language: 'DE' }]
}))

const origin = 'https://store.test'
const bindings = {
  PUBLIC_STORE_DOMAIN: 'example.myshopify.com',
  PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID: 'customer-client',
  PRIVATE_STOREFRONT_API_TOKEN: 'storefront-secret',
  PUBLIC_SHOP_ID: '1234',
  SESSION_SECRET: crypto.randomUUID()
}
function context(path: string, cookie = '', init: RequestInit = {}) {
  const req = new Request(origin + path, {
    ...init, headers: { cookie, 'cf-connecting-ip': '192.0.2.12', ...init.headers }
  })
  return createRequestContext(req, bindings, () => {})
}
async function request(ctx: RequestContext) {
  const result = await shopify(ctx)
  return finish(result!, ctx)
}
async function loggedIn(refreshToken?: string) {
  const manager = await sessionManager(new Request(origin), bindings.SESSION_SECRET)
  manager.setSessionItem('customerAccount', {
    tokens: { accessToken: 'customer-access', refreshToken, expiresAt: refreshToken ? 1 : Date.now() + 60000 }
  })
  return (await manager.commit())!['set-cookie'].split(';')[0]
}

afterEach(() => vi.unstubAllGlobals())

it('strips cookies before public rendering but preserves the same session for the private account request', async () => {
  const cookie = `${await loggedIn()}; cart=one; market=de-de; _shopify_essential=secret`
  const get = (path: string) => worker.fetch(
    new Request(origin + path, { headers: { cookie } }), bindings, {} as ExecutionContext
  )
  const [home, product, account] = await Promise.all([get('/'), get('/de-de/products/item'), get('/account/session')])
  expect(await home.json()).toEqual({ locale: 'en-ca', hasCookie: false, isLoggedIn: false })
  expect(await product.json()).toEqual({ locale: 'de-de', hasCookie: false, isLoggedIn: false })
  expect(home.headers.get('cloudflare-cdn-cache-control')).toContain('public')
  expect(home.headers.has('set-cookie')).toBe(false)
  expect(home.headers.get('vary')).toBe('Accept, User-Agent')
  expect(await account.json()).toEqual({ locale: 'en-ca', hasCookie: true, isLoggedIn: true })
  expect(account.headers.get('cache-control')).toBe('private, no-store')
})

it('binds login state to the storefront, rejects a wrong callback state, and forbids cross-origin logout', async () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  const login = await request(context('/account/login?return_to=https://other.test/'))
  const redirect = new URL(login.headers.get('location')!)
  expect(redirect.origin).toBe('https://shopify.com')
  expect(redirect.searchParams.get('redirect_uri')).toBe(origin + '/account/authorize')
  expect(redirect.searchParams.get('code_challenge_method')).toBe('S256')
  expect(redirect.searchParams.has('state')).toBe(true)
  expect(login.headers.get('cache-control')).toContain('no-store')
  const cookie = login.headers.getSetCookie()[0].split(';')[0]
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const callback = await request(context('/account/authorize?state=wrong&code=x', cookie))
  warning.mockRestore()
  expect(callback.headers.get('location')).toBe(origin + '/?login=failed')
  await expect(request(context('/account/logout', cookie, { method: 'POST', headers: { origin: 'https://other.test' } })))
    .rejects.toMatchObject({ status: 403 })
  expect(fetch).not.toHaveBeenCalled()
})

it('sends an authenticated Hydrogen Customer API document without passing through caller credentials', async () => {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ data: { customer: { id: 'one' } } }))
  vi.stubGlobal('fetch', fetch)
  const ctx = context('/account/orders', await loggedIn(), { headers: { authorization: 'caller' } })
  expect(await inRequest(ctx, () => customer.session())).toMatchObject({ isLoggedIn: true })
  await expect(inRequest(ctx, () => runQuery({ query: FetchAccountCustomer }, 'storefront')))
    .rejects.toMatchObject({ status: 400 })
  const result = await inRequest(ctx, () => runQuery({ query: FetchAccountCustomer }, 'customer'))
  expect(result.data.customer.id).toBe('one')
  const [url, init] = fetch.mock.calls[0]
  expect(url).toBe('https://shopify.com/1234/account/customer/api/2026-10/graphql')
  expect(new Headers(init.headers).get('authorization')).toBe('customer-access')
  expect(new Headers(init.headers).has('cookie')).toBe(false)
  expect(init.redirect).toBe('manual')
  expect(JSON.parse(String(init.body)).query).toContain('query FetchAccountCustomer')
  expect(JSON.stringify(result)).not.toContain('customer-access')
})

it('refreshes once per customer across parallel markets and commits each session to its own cookie', async () => {
  const refresh = vi.fn((body: URLSearchParams) => Response.json({
    access_token: 'renewed-' + body.get('refresh_token'), expires_in: 3600
  }))
  vi.stubGlobal('fetch', async (_url: string, { body, headers }: RequestInit) => {
    if (body instanceof URLSearchParams) return refresh(body)
    const firstName = new Headers(headers).get('authorization')?.replace(/^renewed-/, '')
    return Response.json({ data: { customer: { firstName } } })
  })

  await Promise.all(['alice', 'bob'].map(async id => {
    const ctx = context('/_serverFn/account', await loggedIn(id))
    const before = await ctx.customer.session()
    expect(before.startedAt).toEqual(expect.any(Number))
    const profiles = await inRequest(ctx, () => Promise.all(
      ['en-ca', 'de-de'].map(locale => customer.query(FetchAccountCustomer, { locale }))
    ))
    expect(profiles.map(result => result.data.customer.firstName)).toEqual([id, id])
    const response = await finish(new Response(), ctx)
    expect(response.headers.get('cache-control')).toContain('no-store')
    const cookie = response.headers.getSetCookie().find(value => value.startsWith('__Host-session='))!.split(';')[0]
    const state = await sessionManager(new Request(origin, { headers: { cookie } }), bindings.SESSION_SECRET)
    expect(state.startedAt).toBe(before.startedAt)
    expect(state.getSessionItem('customerAccount')).toMatchObject({ tokens: { accessToken: 'renewed-' + id } })
  }))
  expect(refresh).toHaveBeenCalledTimes(2)
})

it('keeps private tokens on server-side Storefront calls and ignores caller-supplied buyer IPs', async () => {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ data: { shop: { id: 'gid://shopify/Shop/1234' } } }))
  vi.stubGlobal('fetch', fetch)
  const ctx = context('/api/cart', '__Host-session=secret; cart=one', {
    headers: { 'Shopify-Storefront-Private-Token': 'caller', 'Shopify-Storefront-Buyer-IP': '192.0.2.20' }
  })
  expect(shopifyHeaders(ctx.request).has('Shopify-Storefront-Private-Token')).toBe(false)
  await inRequest(ctx, () => storefront.shopInfo())
  const [url, init] = fetch.mock.calls[0]
  const headers = new Headers(init.headers)
  expect(url).toBe('https://example.myshopify.com/api/2026-10/graphql.json')
  expect(headers.get('Shopify-Storefront-Private-Token')).toBe('storefront-secret')
  expect(headers.get('Shopify-Storefront-Buyer-IP')).toBe('192.0.2.12')
  expect(headers.get('cookie')).toBe('cart=one')
  expect(headers.has('authorization')).toBe(false)
})

it('denies anonymous and shared customer queries before contacting Shopify', async () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  await expect(inRequest(context('/account/orders'), () => customer.query(FetchAccountCustomer)))
    .rejects.toMatchObject({ status: 401 })
  const shared = context('/raw/products/gloves.md', await loggedIn())
  expect(await inRequest(shared, () => customer.session())).toMatchObject({ isLoggedIn: false })
  await expect(inRequest(shared, () => customer.query(FetchAccountCustomer))).rejects.toMatchObject({ status: 404 })
  expect(fetch).not.toHaveBeenCalled()
})

it('never lends a server-side private token to the public GraphQL proxy', async () => {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ data: {} }))
  vi.stubGlobal('fetch', fetch)
  const ctx = context('/api/2026-10/graphql.json', await loggedIn(), {
    method: 'POST', headers: { origin, 'content-type': 'application/json', 'Shopify-Storefront-Private-Token': 'untrusted' },
    body: JSON.stringify({ query: 'query Site { shop { name } }' })
  })
  const response = await request(ctx)
  expect(response.status).toBe(200)
  const headers = new Headers(fetch.mock.calls[0][1].headers)
  expect(headers.has('Shopify-Storefront-Private-Token')).toBe(false)
  expect(headers.has('cookie')).toBe(false)
  expect(headers.has('authorization')).toBe(false)
})

it('expires the session on logout and prevents a cross-origin return URL', async () => {
  const response = await request(context('/account/logout?return_to=https://other.test/', await loggedIn(), {
    method: 'POST', headers: { origin }
  }))
  expect(response.status).toBe(303)
  expect(response.headers.get('location')).toBe(origin + '/')
  expect(response.headers.getSetCookie().join()).toContain('1970')
  expect(response.headers.get('cache-control')).toContain('no-store')
})
