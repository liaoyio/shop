import { test as base, type Browser } from '@playwright/test'
import { readShopEnv } from '../plugins/markets'

// 按实际被测站点选择用例。每个 worker 只读一次首页，不执行页面脚本。
async function readShop(browser: Browser, baseURL: string) {
  const { origin, hostname } = new URL(baseURL)
  const page = await browser.newPage({ javaScriptEnabled: false })
  try {
    const response = await page.goto(origin, { waitUntil: 'domcontentloaded' })
    if (!response?.ok() || new URL(page.url()).origin !== origin) {
      throw new Error('Expected a same-origin storefront homepage')
    }
    const { domain, defaultLocale, markets } = await page.evaluate(() => {
      const config = document.querySelector('#shopify-global-bootstrap')?.getAttribute('data-config')
      const domain = config && JSON.parse(config).shop
      if (typeof domain !== 'string' || !domain) throw new Error('Missing Shopify store domain')
      return {
        domain,
        defaultLocale: document.documentElement.lang.toLowerCase(),
        markets: Array.from(document.querySelectorAll<HTMLLinkElement>('link[hreflang]'), link => link.hreflang.toLowerCase())
          .filter(code => /^[a-z]{2,3}-[a-z]{2}$/.test(code))
      }
    })
    const [language, country] = defaultLocale.toUpperCase().split('-')
    const env = readShopEnv()
    const demo = domain === 'mock.myshopify.com'
    const mock = demo || (!!env.MOCK_SHOP_CATALOG && domain === env.MOCK_SHOP_CATALOG + '.myshopify.com')
    const preview = !mock && env.CLOUDFLARE_ENV !== 'production' && !env.PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID
    return {
      defaultLocale, markets, language, country, demo, mock,
      canWriteCart: demo && ['localhost', '127.0.0.1'].includes(hostname),
      accountOrigin: preview && env.PUBLIC_ACCOUNT_ORIGIN ? new URL(env.PUBLIC_ACCOUNT_ORIGIN).origin : '',
      previewAssistant: env.PREVIEW_ASSISTANT === 'true'
    }
  } finally {
    await page.close()
  }
}

export const test = base.extend<object, { shop: Awaited<ReturnType<typeof readShop>> }>({
  shop: [async ({ browser }, use, { project }) => {
    if (!project.use.baseURL) throw new Error('Missing Playwright baseURL')
    await use(await readShop(browser, project.use.baseURL))
  }, { scope: 'worker' }]
})
