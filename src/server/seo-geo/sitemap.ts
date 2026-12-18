import type { QueryRoot } from '@shopify/hydrogen/storefront-api-types'
import { flattenPolicies } from '@/lib/shopify/policy'
import { defaultLocale, markets } from '@/lib/config'
import { storefront } from '@/server/shopify/storefront'
import { cached } from '@/server/cache'

const SITEMAP_TYPES = {
  products: 'PRODUCT',
  collections: 'COLLECTION',
  pages: 'PAGE'
} as const

// Shopify's sitemap pages are fetched a few at a time, a large catalog has hundreds of them
const CONCURRENCY = 4

type Connection<T> = { nodes: T[], pageInfo: { hasNextPage: boolean, endCursor?: string | null } }

// Walks a Storefront connection with its cursor
const paginate = async <T>(fetchPage: (after?: string) => Promise<Connection<T> | undefined>) => {
  const nodes: T[] = []

  for (let after: string | undefined, next = true; next;) {
    const connection = await fetchPage(after)

    nodes.push(...connection?.nodes ?? [])
    next = !!connection?.pageInfo.hasNextPage
    const cursor = connection?.pageInfo.endCursor
    if (next && (!cursor || cursor === after)) throw new Error('Invalid sitemap pagination cursor')
    after = cursor ?? undefined
  }

  return nodes
}

type UrlEntry = { loc: string, lastmod?: string }

function loadUrls() {
  // 列表只含资源路径和更新时间，各市场在渲染 XML 时再拼接本地化地址。
  const client = storefront.forMarket(defaultLocale)
  async function request(query: string, variables?: Record<string, unknown>): Promise<QueryRoot> {
    const { data, errors } = await client.query(query, { variables })
    if (!data || errors?.length) throw new Error('Sitemap query failed')
    return data
  }

  return cached(['sitemap-store-urls'], { maxAge: 3600, staleWhileRevalidate: 86400 }, async () => {
    const resources = await Promise.all(Object.entries(SITEMAP_TYPES).map(async ([path, type]) => {
      const data = await request(`#graphql
        query SitemapPagesCount($type: SitemapType!) {
          sitemap(type: $type) {
            pagesCount {
              count
            }
          }
        }
      `, { type })

      const fetchPage = (page: number) => request(`#graphql
        query SitemapResources($type: SitemapType!, $page: Int!) {
          sitemap(type: $type) {
            resources(page: $page) {
              items {
                handle
                updatedAt
              }
            }
          }
        }
      `, { type, page })

      const count = data.sitemap.pagesCount?.count ?? 0
      const pages: Awaited<ReturnType<typeof fetchPage>>[] = []

      for (let page = 1; page <= count; page += CONCURRENCY) {
        pages.push(...await Promise.all(Array.from({ length: Math.min(CONCURRENCY, count - page + 1) }, (_, index) => fetchPage(page + index))))
      }

      return pages.flatMap(page => (page.sitemap.resources?.items ?? []).map(({ handle, updatedAt }) => ({
        loc: `/${path}/${handle}`,
        lastmod: updatedAt
      })))
    }))

    // Shopify's sitemap only has the handle of an article, without its blog, so blogs and articles are walked page by page
    const [blogs, articles, products] = await Promise.all([
      paginate(async after => (await request(`#graphql
        query SitemapBlogs($after: String) {
          blogs(first: 250, after: $after) {
            nodes {
              handle
            }
            pageInfo {
              hasNextPage
              endCursor
            }
          }
        }
      `, { after })).blogs),
      paginate(async after => (await request(`#graphql
        query SitemapArticles($after: String) {
          articles(first: 250, after: $after) {
            nodes {
              handle
              publishedAt
              blog {
                handle
              }
            }
            pageInfo {
              hasNextPage
              endCursor
            }
          }
        }
      `, { after })).articles),
      // The product sitemap reports the time of the request as `updatedAt`, so the date comes from the products
      paginate(async after => (await request(`#graphql
        query SitemapProducts($after: String) {
          products(first: 250, after: $after) {
            nodes {
              handle
              updatedAt
            }
            pageInfo {
              hasNextPage
              endCursor
            }
          }
        }
      `, { after })).products)
    ])

    const productUpdatedAt = new Map(products.map(({ handle, updatedAt }) => [`/products/${handle}`, updatedAt]))

    const data = await request(`#graphql
      query SitemapPolicies {
        shop {
          privacyPolicy { handle }
          refundPolicy { handle }
          shippingPolicy { handle }
          termsOfService { handle }
        }
      }
    `)

    return [
      ...resources.flat().map(entry => entry.loc.startsWith('/products/') ? { ...entry, lastmod: productUpdatedAt.get(entry.loc) } : entry),
      ...blogs.map(blog => ({ loc: `/blogs/${blog.handle}` })),
      ...articles.map(article => ({ loc: `/blogs/${article.blog.handle}/${article.handle}`, lastmod: article.publishedAt })),
      ...flattenPolicies(data.shop).flatMap(policy => policy?.handle ? [{ loc: `/policies/${policy.handle}` }] : [])
    ]
  })
}

const xml = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const xmlns = 'http://www.sitemaps.org/schemas/sitemap/0.9'
const header = '<?xml version="1.0" encoding="UTF-8"?>\n'
const response = (body: string) => new Response(header + body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } })

export function sitemapIndex(origin: string) {
  const items = markets.map(({ code }) => `<sitemap><loc>${xml(origin)}/__sitemap__/${code}.xml</loc></sitemap>`)
  return response(`<sitemapindex xmlns="${xmlns}">\n${items.join('\n')}\n</sitemapindex>`)
}

export async function sitemap(origin: string, code: string) {
  if (!markets.some(m => m.code === code)) return new Response(null, { status: 404 })
  const resources = await loadUrls()
  const list: UrlEntry[] = [{ loc: '/' }, { loc: '/collections/all' }, { loc: '/blogs' }, ...resources]
  const entries = new Map(list.map(entry => [entry.loc, entry]))
  const href = (locale: string, path: string) => {
    const prefix = locale === defaultLocale ? '' : '/' + locale
    return xml(origin + (prefix && path === '/' ? prefix : prefix + encodeURI(path)))
  }
  const urls = [...entries.values()].map(({ loc, lastmod }) => {
    const links = markets.map(m => `<xhtml:link rel="alternate" hreflang="${m.code}" href="${href(m.code, loc)}"/>`)
    links.push(`<xhtml:link rel="alternate" hreflang="x-default" href="${href(defaultLocale, loc)}"/>`)
    return `<url><loc>${href(code, loc)}</loc>${lastmod ? '<lastmod>' + xml(lastmod) + '</lastmod>' : ''}${links.join('')}</url>`
  })
  return response(`<urlset xmlns="${xmlns}" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>`)
}
