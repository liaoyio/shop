import { expect } from '@playwright/test'
import { test } from './shop'

test.skip(({ shop }) => !shop.demo, 'Uses the default mock.shop navigation and market')
test.use({ reducedMotion: 'reduce' })

test('keyboard navigation moves focus into the menu and back on Escape', async ({ page }) => {
  await page.goto('/')
  await page.waitForFunction(() => document.cookie.includes('market='))
  const men = page.getByRole('banner').getByRole('link', { name: 'Men', exact: true })
  await men.press('ArrowDown')
  await expect(page.locator('#shop-menu a:focus')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(men).toBeFocused()
})

test('assistant reports a gateway failure and clears it without sending the message again', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, 'modelContext', {
      value: { getTools: async () => [], executeTool: async () => {} }
    })
  })
  let count = 0
  await page.route('**/api/assistant', route => {
    count++
    return route.fulfill({ status: 503, json: { message: 'Assistant unavailable' } })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Open the assistant' }).click()
  const input = page.getByRole('dialog').getByRole('textbox')
  await input.fill('hoodie')
  await input.press('Enter')
  await expect(page.getByRole('alert')).toContainText('Assistant unavailable')
  await page.getByRole('button', { name: 'Dismiss error' }).click()
  await expect(page.getByRole('alert')).toBeHidden()
  expect(count).toBe(1)
})
