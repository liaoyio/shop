import { afterEach, expect, it, vi } from 'vitest'
import { loadMarkets } from '../plugins/markets'

afterEach(() => { vi.unstubAllGlobals() })

it('falls back to a translated market without exposing store credentials', async () => {
  const localization = {
    country: { isoCode: 'CA' }, language: { isoCode: 'FR_CA' },
    availableCountries: [{
      isoCode: 'CA',
      availableLanguages: [
        { isoCode: 'FR_CA', endonymName: 'Français (Canada)' },
        { isoCode: 'ZZ', endonymName: 'Missing translation' },
        { isoCode: 'FR', endonymName: 'Français' }
      ]
    }]
  }
  vi.stubGlobal('fetch', async () => Response.json({ data: { localization } }))
  const config = await loadMarkets(process.cwd(), {
    PUBLIC_STORE_DOMAIN: 'test-shop',
    PRIVATE_STOREFRONT_API_TOKEN: 'private-token',
    PUBLIC_STOREFRONT_API_TOKEN: 'public-token'
  })
  expect(config.defaultLocale).toBe('fr-ca')
  expect(config.markets.map(m => m.code)).toEqual(['fr-ca'])
  expect(JSON.stringify(config)).not.toMatch(/private-token|public-token/)
})

it('rejects missing production settings before contacting Shopify', async () => {
  const request = vi.fn()
  vi.stubGlobal('fetch', request)
  const production = { CLOUDFLARE_ENV: 'production' }
  await expect(loadMarkets(process.cwd(), production)).rejects.toThrow('Production requires a Shopify store')
  await expect(loadMarkets(process.cwd(), {
    ...production, PUBLIC_STORE_DOMAIN: 'test-shop', PUBLIC_STOREFRONT_API_TOKEN: 'token'
  })).rejects.toThrow('HTTPS SITE_URL')
  expect(request).not.toHaveBeenCalled()
})

it('fails the staging build when the market query fails', async () => {
  vi.stubGlobal('fetch', async () => new Response(null, { status: 503 }))
  await expect(loadMarkets(process.cwd(), { CLOUDFLARE_ENV: 'staging' })).rejects.toThrow('HTTP 503')
})
