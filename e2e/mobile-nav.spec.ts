import { expect } from '@playwright/test'
import { test } from './shop'

test.use({ viewport: { width: 390, height: 900 }, reducedMotion: 'reduce' })

test('mobile menu preserves expanded links across search and cart, and closes on navigation', async ({ page, shop }) => {
  test.skip(!shop.mock && !shop.accountOrigin, 'The English examples use the demo store menu.')
  await page.goto('/')
  await page.getByRole('button', { name: 'Open menu' }).click()
  const menu = page.getByRole('dialog', { name: 'Open menu' })
  const collections = menu.getByRole('button', { name: 'Collections', exact: true })
  if (shop.accountOrigin) {
    await collections.click()
    await menu.getByRole('button', { name: 'Account' }).click()
    const account = page.getByRole('dialog', { name: 'Sign in or create account' })
    await expect(account.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', shop.accountOrigin + '/account')
    await expect(account.getByRole('link', { name: 'Orders' })).toHaveAttribute('href', shop.accountOrigin + '/account/orders')
    await page.keyboard.press('Escape')
    await expect(account).toBeHidden()
  }

  await menu.getByRole('link', { name: 'Search' }).click()
  const search = page.getByRole('dialog', { name: 'Search' }).getByRole('combobox')
  await expect(search).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(search).toBeHidden()

  await menu.getByRole('link', { name: 'Open Cart' }).click()
  const cart = page.getByRole('dialog', { name: /Cart/ })
  await cart.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(cart).toBeHidden()
  await menu.getByRole('link', { name: shop.accountOrigin ? 'All products' : 'Men', exact: true }).click()
  await expect(page).toHaveURL(shop.accountOrigin ? /\/collections\/all$/ : /\/collections\/men$/)
  await expect(menu).toBeHidden()
})
