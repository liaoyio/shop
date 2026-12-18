import { expect, it, vi } from 'vitest'
import { contextFor } from '@/lib/shop'
import { customerSession, queryCustomer, queryStorefront } from '@/lib/shopify/functions'
import { loadOrder, requireAccount } from '@/loaders/account'

vi.mock('@/lib/config', () => ({
  defaultLocale: 'en-us', markets: [{ code: 'fr-ca', language: 'FR', country: 'CA' }],
  accountEnabled: true, accountOrigin: 'https://shop.test'
}))
vi.mock('@/lib/shopify/functions', () => ({ customerSession: vi.fn(), queryCustomer: vi.fn(), queryStorefront: vi.fn(async () => ({ data: {} })) }))

const shop = contextFor({ origin: 'https://shop.test', locale: 'fr-ca' }, '/account/orders/42', '?from=email&view=all')

it('sends preview shoppers to the localized account without forwarding private search parameters', async () => {
  await expect(requireAccount({ ...shop, origin: 'https://preview.test' })).rejects.toMatchObject({
    options: { href: 'https://shop.test/fr-ca/account/orders/42', reloadDocument: true }
  })
  expect(customerSession).not.toHaveBeenCalled()
})

it('preserves the localized order URL and its query through sign-in', async () => {
  vi.mocked(customerSession).mockResolvedValueOnce({ isEnabled: true, isLoggedIn: false })
  const returnTo = encodeURIComponent('/fr-ca/account/orders/42?from=email&view=all')
  await expect(requireAccount(shop)).rejects.toMatchObject({
    options: { href: '/account/login?return_to=' + returnTo }
  })
  expect(customerSession).toHaveBeenCalledWith({ data: 'fr-ca' })
})

it('returns 404 for unavailable accounts and orders missing from the current account', async () => {
  vi.mocked(customerSession).mockResolvedValueOnce({ isEnabled: false, isLoggedIn: false })
  await expect(requireAccount(shop)).rejects.toMatchObject({ isNotFound: true })
  vi.mocked(queryCustomer).mockResolvedValueOnce({ data: { order: null } })
  await expect(loadOrder(shop.locale, '42')).rejects.toMatchObject({ isNotFound: true })
  expect(queryCustomer).toHaveBeenCalledWith({ data: expect.objectContaining({
    locale: 'fr-ca', variables: { id: 'gid://shopify/Order/42' },
  }) })
  expect(queryStorefront).toHaveBeenLastCalledWith({ data: expect.objectContaining({ locale: 'fr-ca' }) })
})
