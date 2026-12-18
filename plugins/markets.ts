import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseEnv } from 'node:util'
import type { Localization } from '@shopify/hydrogen/storefront-api-types'
import type { Plugin } from 'vite'

const id = 'virtual:markets'
const query = `#graphql
  query FetchAvailableLocales {
    localization {
      country { isoCode }
      language { isoCode }
      availableCountries { isoCode availableLanguages { isoCode endonymName } }
    }
  }
`

export function readShopEnv(root = process.cwd()): NodeJS.ProcessEnv {
  function read(name: string) {
    const file = resolve(root, name)
    return existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {}
  }

  return { ...read('.env'), ...read('.env.' + (process.env.CLOUDFLARE_ENV || 'development')), ...process.env }
}

const code = (language: string, country: string) => (language + '-' + country).toLowerCase()

function selectMarkets({ country, language, availableCountries }: Localization, root: string) {
  const markets = availableCountries.flatMap(({ isoCode: country, availableLanguages }) =>
    availableLanguages
      .filter(({ isoCode }) => !isoCode.includes('_') && existsSync(resolve(root, 'src/i18n/locales', isoCode.toLowerCase() + '.json')))
      .map(({ isoCode: language, endonymName: name }) => ({ code: code(language, country), language, country, name })))
  if (!markets.length) throw Error('No supported Shopify market')
  const preferred = code(language.isoCode, country.isoCode)
  return { markets, defaultLocale: markets.find(m => m.code === preferred)?.code ?? markets[0].code }
}

export async function loadMarkets(root: string, env = readShopEnv(root)) {
  const domain = env.PUBLIC_STORE_DOMAIN?.replace(/^https?:\/\//, '').replace(/\/$/, '')
  const token = env.PRIVATE_STOREFRONT_API_TOKEN || env.PUBLIC_STOREFRONT_API_TOKEN
  const mock = !domain && !token
  const mockCatalog = env.MOCK_SHOP_CATALOG || undefined
  const production = env.CLOUDFLARE_ENV === 'production'
  if (!mock && (!token || !domain)) throw Error('Set PUBLIC_STORE_DOMAIN and a Storefront API token together')
  if (production && mock) throw Error('Production requires a Shopify store')
  if (mockCatalog && !/^[a-z0-9-]+$/.test(mockCatalog)) throw Error('Invalid MOCK_SHOP_CATALOG')
  const host = domain ? (domain.includes('.') ? domain : domain + '.myshopify.com') : (mockCatalog ? mockCatalog + '.mock.shop' : 'mock.shop')
  if (!/^[a-z\d.-]+$/i.test(host)) throw Error('Invalid store domain')

  const siteUrl = env.SITE_URL ? new URL(env.SITE_URL).origin : ''
  if (production && !siteUrl.startsWith('https://')) throw Error('Set HTTPS SITE_URL for production')
  const accountEnabled = !mock && !!env.PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID
  const accountOrigin = !mock && !accountEnabled && env.PUBLIC_ACCOUNT_ORIGIN ? new URL(env.PUBLIC_ACCOUNT_ORIGIN).origin : ''
  if (accountOrigin && (!accountOrigin.startsWith('https://') || accountOrigin === siteUrl || production)) {
    throw Error('Preview accounts require a separate HTTPS storefront')
  }

  const headers = new Headers({ 'Content-Type': 'application/json' })
  if (token) headers.set(env.PRIVATE_STOREFRONT_API_TOKEN ? 'Shopify-Storefront-Private-Token' : 'X-Shopify-Storefront-Access-Token', token)
  let selection
  try {
    const response = await fetch('https://' + host + (mock ? '/api' : '/api/2026-10/graphql.json'), {
      method: 'POST', headers, body: JSON.stringify({ query }), signal: AbortSignal.timeout(15000)
    })
    if (!response.ok) throw Error('Shopify localization HTTP ' + response.status)
    const { data, errors } = await response.json() as { data?: { localization: Localization }, errors?: { message: string }[] }
    if (!data?.localization || errors?.length) throw Error(errors?.[0]?.message ?? 'Missing Shopify localization')
    selection = selectMarkets(data.localization, root)
  } catch (error) {
    if (!mock || env.CLOUDFLARE_ENV) throw error
    console.warn('Could not load mock.shop markets, using en-US', error)
    selection = { defaultLocale: 'en-us', markets: [{ code: 'en-us', language: 'EN', country: 'US', name: 'English' }] }
  }

  // 虚拟模块会进入浏览器，只导出公开字段。
  return {
    ...selection, mock, mockCatalog, siteUrl, accountEnabled, accountOrigin,
    previewAssistant: env.PREVIEW_ASSISTANT === 'true' && !production,
    turnstileSiteKey: env.TURNSTILE_SITE_KEY || ''
  }
}

export default function markets(): Plugin {
  // 同一次 Vite 启动中，浏览器和 SSR 共用一次查询。
  let pending: ReturnType<typeof loadMarkets> | undefined
  return {
    name: 'shopify-markets',
    resolveId(source) {
      if (source === id) return '\0' + id
    },
    async load(source) {
      if (source !== '\0' + id) return
      pending ??= loadMarkets(this.environment.config.root)
      return 'export default ' + JSON.stringify(await pending)
    }
  }
}
