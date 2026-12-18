import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HOME_QUERY } from '@/graphql/home'
import { sessionManager } from '@/server/shopify/session'
import { shopifyHeaders, storefront } from '@/server/shopify/storefront'
import { createRequestContext } from '@/server/context'
import { classify, currentRelease, finish, prefersMarkdown } from '@/server/http'
import { discount, shopifyEndpoint } from '@/server/shopify/routes'
import { changeCountry, readCart, runQuery } from '@/server/shopify/operations'
import { discovery } from '@/server/seo-geo/discovery'
import { readHtml } from '@/server/shopify/html'
import { inRequest } from './request'

vi.mock('@tanstack/react-start', () => import('./request'))
vi.mock('@/lib/config', () => ({
  defaultLocale: 'en-ca', mock: true, mockCatalog: undefined, shopName: 'Test shop', siteUrl: '', accountEnabled: false,
  markets: [{ code: 'en-ca', country: 'CA', language: 'EN' }, { code: 'de-de', country: 'DE', language: 'DE' }]
}))

const site = 'https://example.test'
const request = (path: string, headers: Record<string, string> = {}) => new Request(site + path, { headers })
const context = (req: Request) => createRequestContext(req, {}, () => {})

beforeEach(() => vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Unexpected network request'))))
afterEach(() => vi.unstubAllGlobals())

describe('document negotiation and the cache boundary', () => {
  it.each([
    '/', '/de-de/products/car', '/collections/all', '/de-de/collections/shoes/boots', '/products/car.md', '/raw/index.md'
  ])('shares %s with or without a buyer session', path => {
    expect(classify(request(path)).shared).toBe(true)
    expect(classify(request(path, { cookie: 'cart=one; __Host-session=secret; market=de-de' })).shared).toBe(true)
  })

  it.each([
    '/de-de/account', '/de-de/cart', '/search?q=bag', '/raw/de-de/search.md?q=bag',
    '/account/session', '/api/cart', '/discount/HELLO', '/_serverFn/operation'
  ])('prevents browser and edge caching of %s', async path => {
    const ctx = context(request(path))
    expect(ctx.shared).toBe(false)
    const response = await finish(new Response('', { headers: { 'Cloudflare-CDN-Cache-Control': 'public' } }), ctx)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(response.headers.has('cloudflare-cdn-cache-control')).toBe(false)
  })

  it('does not leak cookies or device credentials to Shopify', () => {
    const req = request('/', {
      cookie: 'cart=one; market=de-de; __Host-session=token; _shopify_essential=value',
      authorization: 'Bearer secret', 'cf-access-jwt-assertion': 'private'
    })
    expect(classify(req).shared).toBe(false)
    expect(classify(request('/', { 'shopify-storefront-consent-management': '1' })).shared).toBe(false)
    expect(shopifyHeaders(req).get('cookie')).toBe('cart=one; _shopify_essential=value')
    expect(shopifyHeaders(req).has('authorization')).toBe(false)
    expect(shopifyHeaders(req).has('cf-access-jwt-assertion')).toBe(false)
    expect(shopifyHeaders(request('/api/ucp/mcp', { authorization: 'Bearer buyer' })).get('authorization')).toBe('Bearer buyer')
  })

  it('uses explicit quality preferences and agent defaults', () => {
    expect(prefersMarkdown(new Headers({ accept: 'text/html, text/markdown;q=0.8' }))).toBe(false)
    expect(prefersMarkdown(new Headers({ accept: 'text/markdown;q=0, */*' }))).toBe(false)
    expect(prefersMarkdown(new Headers({ accept: 'text/markdown, text/html' }))).toBe(true)
    expect(prefersMarkdown(new Headers({ 'user-agent': 'Claude-User' }))).toBe(true)
    expect(prefersMarkdown(new Headers({ 'user-agent': 'Claude-User', accept: 'text/html, text/markdown;q=0' }))).toBe(false)
    expect(classify(request('/de-de/index.md')).route).toBe('/de-de')
    expect(classify(request('/raw/de-de/products/index.md')).route).toBe('/de-de/products/index')
    expect(classify(request('/blogs/news/index.md')).route).toBe('/blogs/news/index')
  })

  it('uses separate browser and edge lifetimes and never caches errors or cookies', async () => {
    const ctx = context(request('/pages/about'))
    const ok = await finish(new Response('page'), ctx)
    expect(ok.headers.get('cache-control')).toContain('max-age=120')
    expect(ok.headers.get('cloudflare-cdn-cache-control')).toContain('max-age=3600, stale-while-revalidate=86400')
    expect(ok.headers.has('vary')).toBe(false)
    for (const response of [
      new Response('', { status: 404 }),
      new Response('', { headers: { 'set-cookie': 'cart=123' } }),
      new Response('', { headers: { 'cache-control': 'Private' } }),
      new Response('', { headers: { 'cloudflare-cdn-cache-control': 'No-Store' } })
    ]) {
      const sent = await finish(response, ctx)
      expect(sent.headers.get('cache-control')).toContain('no-store')
      expect(sent.headers.has('cloudflare-cdn-cache-control')).toBe(false)
    }
  })

  it('rerenders stale or unversioned public HTML and keeps the version internal in production', async () => {
    const env = { CF_VERSION_METADATA: { id: 'v2' }, ENVIRONMENT: 'production' }
    const render = vi.fn(async () => new Response('current HTML'))
    const cached = (id: string) => new Response('cached HTML', { headers: { 'X-Shop-Version': id } })
    for (const old of [cached('v1'), new Response('legacy HTML')]) {
      expect(await (await currentRelease(old, env, render)).text()).toBe('current HTML')
      expect(old.bodyUsed).toBe(true)
    }
    const hit = await currentRelease(cached('v2'), env, render)
    expect(await hit.text()).toBe('cached HTML')
    expect(hit.headers.has('X-Shop-Version')).toBe(false)
    const preview = await currentRelease(cached('v2'), { ...env, ENVIRONMENT: 'staging' }, render)
    expect(preview.headers.get('X-Shop-Version')).toBe('v2')
    expect(render).toHaveBeenCalledTimes(2)
  })

  it.each(['/api/cart', '/account/session', '/api/predictive-search'])(
    'uses the URL market for %s even if another tab changed the market cookie', path => {
      const local = context(request(path, { cookie: 'market=de-de' }))
      const german = context(request('/de-de' + path, { cookie: 'market=en-ca' }))
      expect(local.storefront.locale).toBe('en-ca')
      expect(german.storefront.locale).toBe('de-de')
    }
  )

  it('keeps private data isolated across concurrent requests', async () => {
    const result = await Promise.all(['alice', 'bob'].map(id => {
      const ctx = context(request('/de-de/api/cart', { cookie: 'cart=' + id + '; market=en-ca' }))
      return inRequest(ctx, async () => {
        const client = await storefront.client()
        expect(client.requestContext.locale.country).toBe('DE')
        expect(await storefront.client('de-de')).toBe(client)
        expect(await storefront.client('en-ca')).not.toBe(client)
        return client.requestContext.cookie
      })
    }))
    expect(result).toEqual(['cart=alice', 'cart=bob'])
  })
})

describe('storefront and checkout', () => {
  it('respects the RPC market cookie without overriding explicit markets in parallel queries', async () => {
    vi.stubGlobal('fetch', async (_url: string, { body }: RequestInit) => {
      const { variables } = JSON.parse(String(body))
      return Response.json({ data: { country: variables.country, language: variables.language } })
    })
    const ctx = context(request('/_serverFn/products', { cookie: 'market=de-de' }))
    const results = await inRequest(ctx, () => Promise.all([
      storefront.forMarket('en-ca').query(HOME_QUERY),
      storefront.query(HOME_QUERY),
      runQuery({ query: HOME_QUERY, locale: 'en-ca' }, 'storefront')
    ]))
    expect(results.map(result => result.data)).toEqual([
      { country: 'CA', language: 'EN' }, { country: 'DE', language: 'DE' }, { country: 'CA', language: 'EN' }
    ])
  })

  it('allows an exact storefront operation and rejects arbitrary operations', async () => {
    const fetch = vi.fn(async () => Response.json({ data: { products: [] } }))
    vi.stubGlobal('fetch', fetch)
    await inRequest(context(request('/_serverFn/home')), async () => {
      await expect(runQuery({ query: HOME_QUERY }, 'storefront')).resolves.toEqual({ data: { products: [] } })
      await expect(runQuery({ query: HOME_QUERY + '\nquery Added { shop { id } }' }, 'storefront')).rejects.toMatchObject({ status: 400 })
      await expect(runQuery({ query: HOME_QUERY }, 'customer')).rejects.toMatchObject({ status: 400 })
      await expect(runQuery({ query: HOME_QUERY, locale: 'de-xx' }, 'storefront')).rejects.toMatchObject({ status: 400 })
    })
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('returns an empty cart without a network call and rejects cross-origin cart writes', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    await expect(inRequest(context(request('/_serverFn/layout')), () => readCart('en-ca'))).resolves.toEqual({ cart: null })
    const req = new Request(site + '/api/cart', { method: 'POST', headers: { origin: 'https://other.test' } })
    await expect(inRequest(context(req), () => shopifyEndpoint('cart'))).rejects.toMatchObject({ status: 403 })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('accepts only the active market country, with a cart ID read from the request', async () => {
    const ctx = context(request('/api/cart', { cookie: 'cart=old' }))
    const query = vi.spyOn(ctx.storefront, 'query').mockResolvedValue({ data: { cartBuyerIdentityUpdate: { cart: { id: 'old' }, userErrors: [] } } })
    await expect(inRequest(ctx, () => changeCountry('de-de', 'CA'))).rejects.toMatchObject({ status: 400 })
    await expect(inRequest(ctx, () => changeCountry('de-de', 'DE'))).resolves.toEqual({ updated: true })
    expect(query).toHaveBeenCalledWith(expect.anything(), { locale: 'de-de', variables: { cartId: 'gid://shopify/Cart/old', countryCode: 'DE' } })
  })

  it('recovers from expired carts without allowing a cross-origin discount redirect', async () => {
    const req = request('/discount/HELLO?redirect=https://attacker.test/checkout&tag=a&tag=b', { cookie: 'cart=old; market=de-de' })
    const ctx = context(req)
    const query = vi.spyOn(ctx.storefront, 'query')
      .mockResolvedValueOnce({ data: { cartDiscountCodesUpdate: { cart: null } } })
      .mockResolvedValueOnce({ data: { cartCreate: { cart: { id: 'gid://shopify/Cart/new' } } } })
    const response = await inRequest(ctx, () => discount('HELLO'))
    expect(query.mock.calls[1]?.[1]?.variables).toEqual({ discountCodes: ['HELLO'], country: 'DE', language: 'DE' })
    expect(response.status).toEqual(303)
    expect(response.headers.get('location')).toBe('/?tag=a&tag=b')
    expect(response.headers.get('set-cookie')).toContain('cart=new;')
  })

  it('round-trips encrypted sessions, rejects tampering and expires logout cookies', async () => {
    const password = crypto.randomUUID()
    const state = await sessionManager(request('/account/login'), password)
    state.setSessionItem('customerAccount', { tokens: { accessToken: 'sensitive' } })
    const value = (await state.commit())!['set-cookie']
    expect(value).not.toContain('sensitive')
    expect(value).toContain('Secure; HttpOnly; SameSite=Lax')
    const cookie = value.split(';')[0]
    const restored = await sessionManager(request('/account', { cookie }), password)
    expect(restored.getSessionItem('customerAccount')).toEqual({ tokens: { accessToken: 'sensitive' } })
    const invalid = await sessionManager(request('/account', { cookie: cookie + 'a' }), password)
    expect(invalid.getSessionItem('customerAccount')).toBeUndefined()
    restored.removeSessionItem('customerAccount')
    expect((await restored.commit())?.['set-cookie']).toContain('1970')
  })
})

describe('public content', () => {
  it('returns Markdown search with local market prices and canonical links', async () => {
    const ctx = context(request('/raw/de-de/search.md?q=bag'))
    const query = vi.spyOn(ctx.storefront, 'query').mockResolvedValue({ data: {
      search: { totalCount: 0, nodes: [] }, localization: { country: { isoCode: 'DE', currency: { isoCode: 'EUR' } } }
    } })
    const page = await discovery(ctx.request, ctx.storefront, ctx.document)
    expect(query.mock.calls[0]?.[1]).toMatchObject({ locale: 'de-de', variables: { term: 'bag' } })
    expect(page?.headers.get('link')).toContain(site + '/de-de/search')
    expect(await page?.text()).toContain(site + '/de-de/collections/all')
  })

  it('rejects unknown markets before loading merchant content and strips scripts and styles', async () => {
    const ctx = context(request('/api/shopify-html'))
    const fetch = vi.fn(async () => Response.json({ data: {
      page: { body: '<p>Welcome</p><script>alert(1)</script><style>html{opacity:0}</style>' }
    } }))
    vi.stubGlobal('fetch', fetch)
    const input = { type: 'page' as const, handle: 'info', language: 'EN', country: 'CA' }
    await expect(inRequest(ctx, () => readHtml({ ...input, country: 'XX' }))).rejects.toMatchObject({ status: 400 })
    expect(fetch).not.toHaveBeenCalled()
    const tree = JSON.stringify(await inRequest(ctx, () => readHtml(input)))
    expect(tree).toContain('Welcome')
    expect(tree).not.toMatch(/script|style|alert|opacity/)
  })
})
