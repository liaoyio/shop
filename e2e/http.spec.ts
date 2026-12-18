import { expect, type APIRequestContext, type APIResponse } from '@playwright/test'
import { test } from './shop'

function expectPrivate(response: APIResponse) {
  const headers = response.headers()
  expect(headers['cache-control']).toContain('no-store')
  expect(headers['cdn-cache-control']).toBeUndefined()
  expect(headers['cloudflare-cdn-cache-control']).toBeUndefined()
  expect(['HIT', 'STALE', 'UPDATING', 'REVALIDATED']).not.toContain(headers['cf-cache-status'])
}

async function expectCatalogCache(request: APIRequestContext, response: APIResponse) {
  const headers = response.headers()
  expect(headers['cache-control']).toContain('public, max-age=0')
  // Cloudflare 消费边缘缓存指令后不再透传。公网用同一地址的后续请求验证实际命中。
  if (!headers['cf-ray']) {
    expect(headers['cloudflare-cdn-cache-control']).toContain('max-age=60, stale-while-revalidate=300')
    return
  }
  await expect.poll(async () => {
    const next = await request.get(response.url())
    return next.headers()['cf-cache-status']
  }).toBe('HIT')
}

test('an anonymous visitor gets a private empty cart and session', async ({ request }) => {
  const cart = await request.get('/api/cart')
  expect(cart.status()).toBe(200)
  expectPrivate(cart)
  expect(await cart.json()).toMatchObject({ cart: null })
  const session = await request.get('/account/session')
  expectPrivate(session)
  expect(await session.json()).toMatchObject({ isLoggedIn: false })
  const checkout = await request.get('/checkout', { maxRedirects: 0 })
  expect(checkout.status()).toBe(302)
  expectPrivate(checkout)
  expect(new URL(checkout.headers().location).pathname).toBe('/')
})

test('cross-origin requests and malformed content queries fail before reaching Shopify or the assistant', async ({ request, shop }) => {
  for (const path of ['/api/cart', '/api/assistant', '/account/customer/api/unstable/graphql', '/_serverFn/invalid']) {
    const denied = await request.post(path, { data: {}, headers: { origin: 'https://other.example' } })
    expect(denied.status()).toBe(403)
    expectPrivate(denied)
  }
  const missing = await request.get('/api/shopify-html?type=article&handle=test&language=ZZ&country=XX')
  expect(missing.status()).toBe(400)
  expectPrivate(missing)
  const duplicate = await request.get('/api/shopify-html?type=page&handle=a&handle=b&language=' + shop.language + '&country=' + shop.country)
  expect(duplicate.status()).toBe(400)
  expectPrivate(duplicate)
})

test('server routes answer HEAD, OPTIONS and unsupported methods without rendering a page', async ({ request }) => {
  const head = await request.head('/openapi.json')
  expect(head.status()).toBe(200)
  expect(head.headers()['content-type']).toContain('application/vnd.oai.openapi+json')
  expect((await head.body()).length).toBe(0)
  const cart = await request.head('/api/cart')
  expect(cart.status()).toBe(200)
  expectPrivate(cart)
  const options = await request.fetch('/robots.txt', { method: 'OPTIONS' })
  expect(options.status()).toBe(204)
  const denied = await request.post('/robots.txt')
  expect(denied.status()).toBe(405)
  expect(denied.headers().allow).toBe('GET, HEAD, OPTIONS')
  const assistant = await request.get('/api/assistant')
  expect(assistant.status()).toBe(405)
  expect(assistant.headers().allow).toBe('POST')
  expectPrivate(assistant)
})

test('public HTML ignores cart, account and market cookies before rendering', async ({ request, shop }) => {
  const other = shop.markets.find(code => code !== shop.defaultLocale)
  for (const code of [shop.defaultLocale, ...(other ? [other] : [])]) {
    const prefix = code === shop.defaultLocale ? '' : '/' + code
    const market = prefix ? shop.defaultLocale : other ?? 'de-de'
    const response = await request.get(prefix + '/collections/all', {
      headers: { cookie: 'cart=private-cart-id; __Host-session=private-session; market=' + market }
    })
    expect(response.status()).toBe(200)
    await expectCatalogCache(request, response)
    expect(response.headers()['set-cookie']).toBeUndefined()
    expect(response.headers().vary).not.toMatch(/cookie/i)
    const html = await response.text()
    expect(html.toLowerCase()).toContain('<html lang="' + code + '"')
    expect(html).not.toMatch(/private-cart-id|private-session|cartJson|isLoggedIn/)
  }
})

test('collection redirect keeps repeated filters and the API catalog links to OpenAPI', async ({ request }) => {
  const redirect = await request.get('/collections?filter=a&filter=b', { maxRedirects: 0 })
  expect(redirect.status()).toBe(301)
  expect(redirect.headers().location).toBe('/collections/all?filter=a&filter=b')
  const catalog = await request.get('/.well-known/api-catalog')
  expect(catalog.headers()['content-type']).toContain('application/linkset+json')
  expect((await catalog.json()).linkset[0]['service-desc'][0].href).toMatch(/\/openapi\.json$/)
  const openapi = await request.get('/openapi.json')
  expect(openapi.headers()['content-type']).toContain('application/vnd.oai.openapi+json')
  const { paths } = await openapi.json()
  expect(paths['/api/ucp/mcp'].post.operationId).toBe('callUcpMcpServer')
  expect(paths['/products/{segment}.md'].get).toBeDefined()
})

test('the sitemap index links to a working market XML document', async ({ request, shop }) => {
  const sitemap = await request.get('/sitemap.xml', { maxRedirects: 0 })
  expect(sitemap.status()).toBe(307)
  expect(sitemap.headers().location).toBe('/sitemap_index.xml')
  const path = `/__sitemap__/${shop.defaultLocale}.xml`
  const index = await request.get('/sitemap_index.xml')
  expect(await index.text()).toContain(path + '</loc>')
  const document = await request.get(path)
  expect(document.status()).toBe(200)
  expect(document.headers()['content-type']).toContain('application/xml')
  expect(await document.text()).toContain('hreflang="x-default"')
  expect((await request.get('/__sitemap__/zz-zz.xml')).status()).toBe(404)
})

test('HTML alternatives, raw docs and search follow the correct caching rules', async ({ request }) => {
  const html = await request.get('/', { headers: { accept: 'text/html, text/markdown;q=0' } })
  expect(html.status()).toBe(200)
  expect(html.headers()['content-type']).toContain('text/html')
  await expectCatalogCache(request, html)
  expect(html.headers().vary).not.toMatch(/Cookie/i)
  const authorized = await request.get('/', { headers: { authorization: 'Bearer test' } })
  expectPrivate(authorized)
  const page = await request.get('/index.md')
  expect(page.status()).toBe(200)
  expect(page.headers()['content-type']).toContain('text/markdown')
  expect(page.headers()['cache-control']).toContain('max-age=120')
  expect(page.headers().link).toContain('rel="canonical"')
  for (const headers of [{ accept: 'text/markdown' }, { 'user-agent': 'ChatGPT-User' }] as Record<string, string>[]) {
    const negotiated = await request.get('/', { headers })
    expect(negotiated.headers()['content-type']).toContain('text/markdown')
    expect(await negotiated.text()).toBe(await page.text())
  }
  const search = await request.get('/raw/search.md?q=hat')
  expectPrivate(search)
  expect(await search.text()).toContain('hat')
  const missing = await request.get('/raw/products/no-such-article-test-000.md')
  expect(missing.status()).toBe(404)
  expectPrivate(missing)
})

test('Shopify pages, blog articles and policies share the sanitized renderer', async ({ request, shop }) => {
  test.skip(!shop.demo, 'Fixture handles belong to mock.shop')
  for (const [type, handle, blog] of [['page', 'liquid'], ['article', 'liquidpeak-450', 'news'], ['policy', 'refund-policy']]) {
    const res = await request.get('/api/shopify-html', {
      params: { type, handle, ...(blog && { blog }), language: shop.language, country: shop.country }
    })
    expect(res.status()).toBe(200)
    expect(res.headers()['cache-control']).toContain('max-age=0')
    const { nodes } = await res.json()
    expect(nodes.length).toBeGreaterThan(0)
    expect(JSON.stringify(nodes)).not.toMatch(/\["(script|style|meta|link)",/)
  }
})

test('predictive search to isolated cart, discount, note and removal on the local mock store', async ({ request, playwright, baseURL, shop }) => {
  test.skip(!shop.canWriteCart, 'Never mutate a deployed store')
  const head = await request.head('/discount/HEAD-CHECK', { maxRedirects: 0 })
  expect(head.status()).toBe(303)
  expect(head.headers()['set-cookie']).toBeUndefined()
  const search = await request.get('/api/predictive-search?q=beanie')
  expect(search.status()).toBe(200)
  const product = (await search.json()).items.products[0]
  const merchandiseId = product.selectedOrFirstAvailableVariant.id
  const add = await request.post('/api/cart', { data: { lines: [{ merchandiseId, quantity: 1 }] } })
  expect(add.status()).toBe(200)
  expectPrivate(add)
  expect(add.headers()['set-cookie']).toContain('cart=')
  const { cart } = await (await request.get('/api/cart')).json()
  expect(cart.totalQuantity).toBe(1)
  expect(cart.discountAllocations).toBeInstanceOf(Array)
  expect(new URL(cart.checkoutUrl).protocol).toBe('https:')
  const visitor = await playwright.request.newContext({ baseURL })
  try {
    expect(await (await visitor.get('/api/cart')).json()).toMatchObject({ cart: null })
  } finally {
    await visitor.dispose()
  }
  const id = cart.lines.nodes[0].id
  const update = await request.post('/api/cart', { data: { lines: [{ id, quantity: 2 }] } })
  expect((await update.json()).cart.totalQuantity).toBe(2)
  const note = await request.post('/api/cart', { data: { note: 'Test note' } })
  expect((await note.json()).cart.note).toBe('Test note')
  const discount = await request.get('/discount/TEST-CODE?redirect=https://other.example&tag=x&tag=y', { maxRedirects: 0 })
  expect(discount.status()).toBe(303)
  expect(discount.headers().location).toBe('/?tag=x&tag=y')
  expectPrivate(discount)
  const remove = await request.post('/api/cart', { data: { lines: [{ id, quantity: 0 }] } })
  expect((await remove.json()).cart.totalQuantity).toBe(0)
})

test('unknown pages, invalid orders and extra path segments return the storefront 404', async ({ request }) => {
  for (const path of ['/missing', '/account/orders/abc', '/account/orders/42/extra', '/products/shirt/extra']) {
    const response = await request.get(path, { maxRedirects: 0 })
    expect(response.status(), path).toBe(404)
    expect(await response.text()).toContain('<main')
  }
})
