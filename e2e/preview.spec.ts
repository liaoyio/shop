import { expect, type Page } from '@playwright/test'
import { test } from './shop'

test.skip(({ shop }) => !shop.accountOrigin || shop.defaultLocale !== 'en-us' || !shop.markets.includes('fr-fr'), 'Uses the multilingual reference catalog')
test.use({ locale: 'en-US', reducedMotion: 'reduce' })

async function ready(page: Page, locale = 'en-us') {
  await page.waitForFunction(code => document.cookie.includes('market=' + code), locale)
}

for (const locale of ['en-us', 'fr-fr']) {
  test(`collection, product and return links preserve the market for ${locale}`, async ({ page }) => {
    const prefix = locale === 'en-us' ? '' : '/' + locale
    const shoes = prefix + '/collections/men/shoes'
    const product = prefix + '/products/canvas-sneakers'
    const canonical = page.locator('link[rel="canonical"]')
    await page.goto(prefix + '/collections/men')
    await ready(page, locale)
    await page.locator(`main nav a[href="${shoes}"]`).click()
    await expect(canonical).toHaveAttribute('href', new URL(shoes, page.url()).href)
    await page.locator(`main article a[href="${product}"]`).first().click()
    await expect(canonical).toHaveAttribute('href', new URL(product, page.url()).href)
    const trail = page.locator('main nav[aria-label="Breadcrumb"] a')
    await expect(trail.first()).toHaveAttribute('href', prefix || '/')
    await expect(trail.last()).toHaveAttribute('href', shoes)
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(shoes)
  })
}

test('a product keeps its category on reload and Escape restores the filtered listing', async ({ page }) => {
  const listing = '/collections/men?filter.v.availability=1'
  await page.goto(listing)
  await ready(page)
  await page.locator('main article a[href="/products/men-crewneck"]').first().click()
  await expect(page).toHaveURL('/products/men-crewneck')
  const category = page.locator('nav[aria-label="Breadcrumb"] a').last()
  await expect(category).toHaveAttribute('href', '/collections/men/tops')
  // 让 ready 等到刷新后的客户端重新写入市场 Cookie。
  await page.context().clearCookies({ name: 'market' })
  await page.reload()
  await ready(page)
  await expect(category).toHaveAttribute('href', '/collections/men/tops')
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(listing)
  await page.locator('a[href="#filters"]').click()
  await expect(page.getByRole('dialog').getByRole('checkbox', { name: /In stock/ })).toBeChecked()
})

test('unknown, explicit default and duplicated market prefixes return 404', async ({ request }) => {
  for (const path of ['/zz-zz', '/zz-zz/products/canvas-sneakers', '/en-us', '/fr-fr/fr-fr/products/canvas-sneakers',
    '/zz-zz/collections', '/en-us/collections', '/zz-zz/account/session']) {
    const response = await request.get(path, { maxRedirects: 0 })
    expect(response.status(), path).toBe(404)
  }
})

test('policy navigation replaces the server-rendered text and restores it on return', async ({ page }) => {
  await page.goto('/policies/refund-policy')
  await ready(page)
  const body = page.locator('main p').first()
  const refund = await body.innerText()
  await page.locator('main nav a[href="/policies/shipping-policy"]').click()
  await expect(page).toHaveURL('/policies/shipping-policy')
  await expect(body).toBeVisible()
  await expect(body).not.toHaveText(refund)
  await page.goBack()
  await expect(body).toHaveText(refund)
})

test('market selection keeps the chosen variant, updates currency and translates the product', async ({ page, shop }) => {
  test.skip(!shop.markets.includes('en-fr'), 'Switching countries first requires English in France')
  await page.goto('/products/high-top-sneakers?Size=7')
  await ready(page)
  const currency = page.locator('meta[property="product:price:currency"]')
  const trigger = page.getByRole('banner').getByRole('button', { name: 'Country and language' })
  const picker = page.getByRole('dialog', { name: 'Country and language' })
  await expect(currency).toHaveAttribute('content', 'USD')
  await trigger.click()
  await picker.getByRole('combobox', { name: 'Country/region' }).click()
  // 市场 Cookie 在跳转前就会写入。等新页面挂载并读取购物车后再切换语言。
  const englishCart = page.waitForResponse('/en-fr/api/cart')
  await page.getByRole('option', { name: /France EUR/ }).click()
  await expect(page).toHaveURL(/\/en-fr\/products\/high-top-sneakers\?Size=7$/)
  await expect(currency).toHaveAttribute('content', 'EUR')
  expect((await englishCart).headers()['cache-control']).toContain('no-store')
  await trigger.click()
  await picker.getByRole('combobox', { name: 'Language' }).click()
  const frenchCart = page.waitForResponse('/fr-fr/api/cart')
  await page.getByRole('option', { name: /Français/i }).click()
  await expect(page).toHaveURL(/\/fr-fr\/products\/high-top-sneakers\?Size=7$/)
  expect((await frenchCart).headers()['cache-control']).toContain('no-store')
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr-FR')
  await expect(currency).toHaveAttribute('content', 'EUR')
  await expect(page.getByRole('button', { name: 'Ajouter au panier', exact: true }).first()).toBeEnabled()
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new URL('/fr-fr/products/high-top-sneakers', page.url()).href)
})

test('availability and price filters return matching products after a reload', async ({ page }) => {
  await page.goto('/collections/men')
  await ready(page)
  const grid = page.locator('main article')
  await page.locator('a[href="#filters"]').click()
  const drawer = page.getByRole('dialog')
  await drawer.getByRole('checkbox', { name: /In stock/ }).check()
  await expect(page).toHaveURL(/filter.v.availability=1/)
  const high = drawer.locator('input[name="filter.v.price.lte"]')
  await high.fill('50')
  await expect(page).toHaveURL(/filter.v.price.lte=50/)
  await drawer.getByRole('button', { name: 'Apply' }).click()
  await expect(drawer).toBeHidden()
  await expect(grid.first()).toBeVisible()
  await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0)
  const products = () => grid.locator('a[aria-label]').evaluateAll(links => links.map(link => link.getAttribute('href')))
  const filtered = await products()
  expect(filtered.length).toBeGreaterThan(0)
  expect(filtered).not.toContain('/products/high-top-sneakers')
  await page.reload()
  await expect.poll(products).toEqual(filtered)
})

test('predictive search and localized navigation use the selected language', async ({ page }) => {
  await page.goto('/fr-fr')
  await ready(page, 'fr-fr')
  await page.locator('header a[href="/fr-fr/search"]').first().click()
  const input = page.getByRole('dialog').getByRole('combobox')
  await input.fill('shirt')
  await expect(page.getByRole('option').nth(1)).toBeVisible()
  await input.press('Enter')
  await expect(page).toHaveURL(/\/fr-fr\/search\?q=shirt/)
  await expect(page.locator('main article').first()).toBeVisible()
  await expect(page.locator('main article a').first()).toHaveAttribute('href', /^\/fr-fr\/products\//)
})

test('preview assistant shows real products, policy and cart without sending a model request', async ({ page, shop }) => {
  test.skip(!shop.previewAssistant, 'Read-only preview mode')
  await page.setViewportSize({ width: 390, height: 844 })
  const calls: string[] = []
  await page.route('**/api/assistant', route => {
    calls.push(route.request().url())
    return route.abort()
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Open the assistant' }).click()
  const dialog = page.getByRole('dialog', { name: 'Assistant' })
  await dialog.getByRole('button', { name: /return policy/ }).click()
  await expect(dialog.getByRole('link', { name: 'Return policy' })).toHaveAttribute('href', '/policies/refund-policy')
  await dialog.getByRole('button', { name: 'Clear the conversation' }).click()
  await dialog.getByRole('button', { name: /in my cart/ }).click()
  await expect(dialog.locator('a[href="/cart"]')).toBeVisible()
  const input = dialog.getByRole('textbox')
  await input.fill('sneakers')
  await input.press('Enter')
  await expect(dialog.locator('a[href="/products/high-top-sneakers"]')).toBeVisible()
  expect(calls).toEqual([])
})

test('localized blog routes preserve the market through navigation and refresh', async ({ page }) => {
  await page.goto('/fr-fr/blogs')
  await ready(page, 'fr-fr')
  const canonical = page.locator('link[rel="canonical"]')
  await expect(canonical).toHaveAttribute('href', /\/fr-fr\/blogs$/)
  await page.locator('main a[href="/fr-fr/blogs/news"]').click()
  await expect(canonical).toHaveAttribute('href', /\/fr-fr\/blogs\/news$/)
  const article = page.locator('main h2 a').first()
  const title = await article.innerText()
  await article.click()
  await expect(page).toHaveURL(/\/fr-fr\/blogs\/news\/[^/]+$/)
  await expect(page.locator('main h1')).toHaveText(title)
  await page.reload()
  await expect(page.locator('main h1')).toHaveText(title)
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr-FR')
})

test('the account redirect keeps a numeric order ID and the active market', async ({ request, shop }) => {
  const path = '/fr-fr/account/orders/42'
  const response = await request.get(path, { maxRedirects: 0 })
  expect(response.status()).toBe(307)
  expect(response.headers().location).toBe(shop.accountOrigin + path)
})
