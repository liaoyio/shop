import { expect, type Page } from '@playwright/test'
import { test } from './shop'

const sneakers = '/products/high-top-sneakers'

test.skip(({ shop }) => !shop.demo, 'These product handles, prices and variants belong to the default mock.shop catalog')

async function openPage(page: Page, path: string) {
  await page.goto(path)
  await page.waitForFunction(() => document.cookie.includes('market='))
}

test('a variant updates stock, metadata and Shop Pay without adding a history entry', async ({ page }) => {
  await openPage(page, '/collections/men')
  await page.locator(`main a[href="${sneakers}"]`).first().click()
  const panel = page.getByRole('complementary', { name: 'Configure High Top Sneakers' })
  await panel.getByRole('link', { name: '9 Sold out' }).click()
  await expect(page).toHaveURL(/high-top-sneakers\?Size=9$/)
  await expect(panel.getByRole('button', { name: 'Sold out' })).toBeDisabled()
  await expect(page.locator('meta[property="product:availability"]')).toHaveAttribute('content', 'out of stock')
  await expect(panel.locator('[rel="nofollow"]')).not.toHaveAttribute('href')
  await panel.getByRole('link', { name: '7', exact: true }).click()
  await expect(page).toHaveURL(/high-top-sneakers\?Size=7$/)
  await expect(panel.getByRole('button', { name: 'Add to Cart' })).toBeEnabled()
  await panel.getByRole('spinbutton').press('ArrowUp')
  await expect(panel.getByRole('spinbutton')).toHaveValue('2')
  const variantId = (await panel.locator('input[name="merchandiseId"]').inputValue()).split('/').pop()
  const shopPay = new URL(await panel.getByRole('link', { name: 'Buy with Shop Pay' }).getAttribute('href') ?? '', page.url())
  expect(shopPay.pathname).toBe('/cart/' + variantId + ':2')
  expect(Object.fromEntries(shopPay.searchParams)).toMatchObject({ payment: 'shop_pay', channel: 'headless', locale: 'en-CA' })
  await page.goBack()
  await expect(page).toHaveURL('/collections/men')
})

test('Escape closes the image viewer before leaving the product page', async ({ page }) => {
  await openPage(page, '/products/hoodie')
  await page.getByRole('button', { name: 'Enlarge image' }).click()
  const viewer = page.getByRole('dialog')
  await expect(viewer).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
  await expect(page).toHaveURL('/products/hoodie')
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL('/collections/all')
})

test('mobile quick add, cart drawer, order note and rejected discount use the same cart', async ({ page, shop }) => {
  test.skip(!shop.canWriteCart, 'Cart mutations only run against a local mock storefront')
  await page.setViewportSize({ width: 390, height: 844 })
  await openPage(page, sneakers)
  const quick = page.getByRole('button', { name: 'Choose Options: Hoodie', exact: true })
  await quick.click()
  const modal = page.getByRole('dialog', { name: 'Choose Options' })
  await modal.getByRole('link', { name: 'Medium', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(sneakers + '$'))
  await modal.getByRole('button', { name: 'Add to Cart' }).click()

  const drawer = page.getByRole('dialog', { name: /^Cart/ })
  await expect(drawer.getByText('Medium / Green')).toBeVisible()
  await drawer.getByRole('button', { name: 'Increase quantity' }).click()
  await expect(drawer.getByLabel('Quantity', { exact: true }).locator('input')).toHaveValue('2')
  await drawer.getByRole('link', { name: 'View cart' }).click()
  await expect(page).toHaveURL(/\/cart$/)
  const cart = page.getByRole('main')
  await cart.getByLabel('Order note').fill('Gift wrap')
  await cart.getByRole('button', { name: 'Save note' }).click()
  await expect(cart.getByRole('button', { name: 'Save note' })).toHaveAttribute('aria-disabled', 'true')
  await cart.getByLabel('Discount code').fill('NOTAREALCODE')
  await cart.getByRole('button', { name: 'Apply' }).click()
  await expect(cart.getByRole('alert')).toHaveText(/valid discount code/i)
  await expect(cart.getByRole('link', { name: 'Checkout' })).toHaveAttribute('href', /^https:\/\//)
  await page.reload()
  await expect(cart.getByLabel('Order note')).toHaveValue('Gift wrap')
  await expect(cart.getByText('NOTAREALCODE')).not.toBeVisible()
  const loaded = page.waitForResponse(response => response.url().endsWith('/api/cart') && response.request().method() === 'GET')
  const home = await page.goto('/')
  expect(home?.headers()['cloudflare-cdn-cache-control']).toContain('public')
  expect(await home?.text()).not.toContain('Gift wrap')
  expect((await loaded).headers()['cache-control']).toContain('no-store')
  await page.getByRole('link', { name: 'Open cart, 2 items' }).click()
  await drawer.getByRole('link', { name: 'View cart' }).click()
  await expect(cart.getByLabel('Order note')).toHaveValue('Gift wrap')
  await cart.getByRole('button', { name: 'Remove item' }).click()
  await expect(cart.getByText('Your cart is empty.')).toBeVisible()
})

test('WebMCP applies selections to the quick-add product and confirms the server result after it closes', async ({ page, shop }) => {
  test.skip(!shop.canWriteCart, 'Cart mutations only run against a local mock storefront')
  // 只模拟浏览器的工具注册接口。选项和加购仍通过真实 React 组件与本地购物车接口。
  await page.addInitScript(() => {
    const tools = new Map<string, { execute: (args: unknown) => Promise<string> }>()
    Object.defineProperty(document, 'modelContext', {
      configurable: true,
      value: {
        registerTool(tool: { name: string, execute: (args: unknown) => Promise<string> }) {
          tools.set(tool.name, tool)
          return () => tools.delete(tool.name)
        },
        getTools: () => [...tools.keys()],
        executeTool: (name: string, args: unknown) => tools.get(name)?.execute(args)
      }
    })
  })
  const execute = (name: string, args: unknown) => page.evaluate(
    ({ name, args }) => (document as any).modelContext.executeTool(name, args) as Promise<string>,
    { name, args }
  )
  await openPage(page, sneakers)
  const selected = JSON.parse(await execute('select_options', { options: { size: '7' } }))
  expect(selected.selected.Size).toBe('7')
  await expect(page).toHaveURL(/Size=7$/)
  await page.getByRole('button', { name: 'Choose Options: Hoodie', exact: true }).click()
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Add to Cart' })).toBeEnabled()
  const modal = JSON.parse(await execute('select_options', { options: { size: 'Medium', color: 'green' } }))
  expect(modal.product).toBe('Hoodie')
  expect(modal.selected).toMatchObject({ Size: 'Medium', Color: 'Green' })
  await expect(execute('add_to_cart', { quantity: 0 })).rejects.toThrow(/whole number/)
  await expect(execute('add_to_cart', { quantity: 1 })).resolves.toMatch(/^Added 1 × Hoodie/)
  const cart = page.getByRole('dialog', { name: /^Cart/ })
  await expect(cart.getByText('Medium / Green')).toBeVisible()
  await cart.getByRole('button', { name: 'Remove item' }).click()
  await expect(cart.getByText('Your cart is empty.')).toBeVisible()
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })
  test('a selected variant can be added and removed with native forms', async ({ page, shop }) => {
    test.skip(!shop.canWriteCart, 'Cart mutations only run against a local mock storefront')
    await page.goto(sneakers)
    const panel = page.getByRole('complementary', { name: 'Configure High Top Sneakers' })
    await panel.getByRole('link', { name: '7', exact: true }).click()
    await expect(page).toHaveURL(/Size=7$/)
    await panel.getByRole('button', { name: 'Add to Cart' }).click()
    await page.getByRole('link', { name: 'Open Cart', exact: true }).click()
    await expect(page).toHaveURL(/\/cart$/)
    await expect(page.getByText('7', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Remove item' }).click()
    await expect(page.getByText('Your cart is empty.')).toBeVisible()
  })
})
