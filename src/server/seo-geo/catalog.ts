import type { CountryCode, CurrencyCode, Product, QueryRoot } from '@shopify/hydrogen/storefront-api-types'
import { formatMoney } from '@shopify/hydrogen'
import { NodeHtmlMarkdown } from 'node-html-markdown'
import { flattenPolicies } from '@/lib/shopify/policy'
import { markets, defaultLocale, shopName } from '@/lib/config'
import { localized } from '@/server/shopify/market'
import type { RequestStorefront } from '@/server/shopify/storefront'

const getMarkets = () => markets.map(({ code }) => ({ code, prefix: code === defaultLocale ? '' : '/' + code }))

// Store data goes into the agent markdown as is, so the characters that would end a link text or a table cell are escaped

export const escapeLinkText = (text: string) => text.replace(/[\\[\]]/g, '\\$&')

export const escapeTableCell = (text: string) => text.replace(/[\\|]/g, '\\$&').replace(/\s*\n\s*/g, ' ')

type Money = { amount: string, currencyCode: CurrencyCode }

type AgentLocale = ReturnType<typeof localized>

export const toMarkdown = (html?: string | null) => html ? NodeHtmlMarkdown.translate(html).trim() : ''

const document = (lines: Array<string | false | null | undefined>) => lines.filter(line => typeof line === 'string').join('\n').replace(/\n{3,}/g, '\n\n').trim()

// The currency code tells `$` apart between markets, like USD and CAD
const formatPrice = (money: Money, locale: AgentLocale) => `${formatMoney(money, { locale: locale.code }).toString()} ${money.currencyCode}`

const formatPriceRange = (min: Money, max: Money, locale: AgentLocale) => min.amount === max.amount
  ? formatPrice(min, locale)
  : `${formatPrice(min, locale)} to ${formatPrice(max, locale)}`

// The API names the country in the market's language, like `Deutschland`, and mock.shop doesn't name it at all
const countryName = (country: { isoCode: CountryCode, name?: string | null }) =>
  new Intl.DisplayNames(['en'], { type: 'region' }).of(country.isoCode) || country.name || country.isoCode

const formatProductList = (products: Product[], locale: AgentLocale) => products.map(product =>
  `- [${escapeLinkText(product.title)}](${locale.prefix}/products/${product.handle}): ${formatPriceRange(product.priceRange.minVariantPrice, product.priceRange.maxVariantPrice, locale)}${product.availableForSale ? '' : ', sold out'}`)

// Markdown 协商早于全局请求中间件完成，创建目录时就绑定当前请求的店铺。
export class Catalog {
  constructor(private readonly storefront: Pick<RequestStorefront, 'query'>) {}

  private async query(locale: string, source: string, variables?: Record<string, unknown>): Promise<QueryRoot | undefined> {
    const { data } = await this.storefront.query(source, { locale, variables })
    return data
  }

  async list() {
    const data = await this.query(defaultLocale, `#graphql
      query AgentPages {
        collections(first: 250) {
          nodes {
            handle
            title
            description
          }
        }
        products(first: 250, sortKey: BEST_SELLING) {
          nodes {
            handle
            title
            description
          }
        }
        pages(first: 250) {
          nodes {
            handle
            title
          }
        }
        blogs(first: 25) {
          nodes {
            handle
            title
            articles(first: 100, sortKey: PUBLISHED_AT, reverse: true) {
              nodes {
                handle
                title
              }
            }
          }
        }
        shop {
          ...ShopPoliciesFields
        }
      }
    `)

    if (!data) return []

    // `llms.txt` lists one line per page, so long descriptions are cut to their first sentence
    const summary = (description?: string) => description?.split(/(?<=[.!?])\s/)[0]?.trim() || undefined

    return [
      { route: '/', title: 'Home', section: 'Shop' },
      { route: '/collections/all', title: 'All products', description: 'Every product of the store, best sellers first.', section: 'Collections' },
      ...data.collections.nodes.map(({ handle, title, description }) => ({ route: `/collections/${handle}`, title, description: summary(description), section: 'Collections' })),
      ...data.products.nodes.map(({ handle, title, description }) => ({ route: `/products/${handle}`, title, description: summary(description), section: 'Products' })),
      ...data.pages.nodes.map(({ handle, title }) => ({ route: `/pages/${handle}`, title, section: 'Pages' })),
      ...(data.blogs.nodes.length ? [{ route: '/blogs', title: 'Blogs', section: 'Blog' }] : []),
      ...data.blogs.nodes.flatMap(blog => [
        { route: `/blogs/${blog.handle}`, title: blog.title, section: 'Blog' },
        ...blog.articles.nodes.map(({ handle, title }) => ({ route: `/blogs/${blog.handle}/${handle}`, title, section: 'Blog' }))
      ]),
      ...flattenPolicies(data.shop).map(({ handle, title, body }) => ({
        route: `/policies/${handle}`, title, section: 'Policies', body
      }))
    ]
  }

  async get(route: string, term?: string | null) {
    const locale = localized(route)
    const [, type, handle, child] = locale.path.split('/')

    if (!type) return this.getHome(locale)
    if (type === 'blogs' && !handle) return this.getBlogs(locale)
    if (type === 'search' && !handle) return this.getSearch(locale, term)
    if (!handle) return null

    switch (type) {
      case 'products':
        return child ? null : this.getProduct(locale, handle)
      case 'collections':
        return child ? null : this.getCollection(locale, handle)
      case 'pages':
        return child ? null : this.getPage(locale, handle)
      case 'policies':
        return child ? null : this.getPolicy(locale, handle)
      case 'blogs':
        return child ? this.getArticle(locale, handle, child) : this.getBlog(locale, handle)
      default:
        return null
    }
  }

  private async getProduct(locale: AgentLocale, handle: string) {
    const data = await this.query(locale.code, `#graphql
      query AgentProduct($handle: String!, $language: LanguageCode, $country: CountryCode)
      @inContext(language: $language, country: $country) {
        product(handle: $handle) {
          title
          vendor
          productType
          descriptionHtml
          updatedAt
          seo {
            description
          }
          featuredImage {
            url
            altText
          }
          options {
            name
            optionValues {
              name
            }
          }
          variants(first: 100) {
            nodes {
              title
              availableForSale
              price {
                amount
                currencyCode
              }
              compareAtPrice {
                amount
                currencyCode
              }
            }
          }
        }
      }
    `, { handle })

    const product = data?.product

    if (!product) return null

    const variants = product.variants.nodes.filter(variant => variant.title !== 'Default Title')
    const [variant] = product.variants.nodes

    return {
      title: product.title,
      description: product.seo.description ?? undefined,
      updatedAt: product.updatedAt,
      markdown: document([
        `# ${product.title}`,
        '',
        product.featuredImage && `![${escapeLinkText(product.featuredImage.altText ?? product.title)}](${product.featuredImage.url})`,
        product.featuredImage && '',
        product.vendor && `- Vendor: ${product.vendor}`,
        product.productType && `- Type: ${product.productType}`,
        !variants.length && variant && `- Price: ${formatPrice(variant.price, locale)}${variant.compareAtPrice ? ` (was ${formatPrice(variant.compareAtPrice, locale)})` : ''}`,
        !variants.length && variant && `- Availability: ${variant.availableForSale ? 'In stock' : 'Sold out'}`,
        ...product.options
          .filter(option => option.optionValues.length > 1)
          .map(option => `- ${option.name}: ${option.optionValues.map(value => value.name).join(', ')}`),
        '',
        toMarkdown(product.descriptionHtml),
        ...(variants.length
          ? [
              '',
              '## Variants',
              '',
              '| Variant | Price | Availability |',
              '| --- | --- | --- |',
              ...variants.map(variant => `| ${escapeTableCell(variant.title)} | ${formatPrice(variant.price, locale)} | ${variant.availableForSale ? 'In stock' : 'Sold out'} |`)
            ]
          : [])
      ])
    }
  }

  // `/collections/all` is a page of the template, not a Shopify collection
  private async getAllProducts(locale: AgentLocale) {
    const data = await this.query(locale.code, `#graphql
      query AgentAllProducts($language: LanguageCode, $country: CountryCode)
      @inContext(language: $language, country: $country) {
        products(first: 100, sortKey: BEST_SELLING) {
          nodes {
            ...AgentProductListFields
          }
        }
      }
    `)

    if (!data) return null

    return {
      title: 'All products',
      markdown: document(['# All products', '', ...formatProductList(data.products.nodes, locale)])
    }
  }

  private async getCollection(locale: AgentLocale, handle: string) {
    if (handle === 'all') return this.getAllProducts(locale)

    const data = await this.query(locale.code, `#graphql
      query AgentCollection($handle: String!, $language: LanguageCode, $country: CountryCode)
      @inContext(language: $language, country: $country) {
        collection(handle: $handle) {
          title
          descriptionHtml
          updatedAt
          seo {
            description
          }
          products(first: 100) {
            nodes {
              ...AgentProductListFields
            }
          }
        }
      }
    `, { handle })

    const collection = data?.collection

    if (!collection) return null

    return {
      title: collection.title,
      description: collection.seo.description ?? undefined,
      updatedAt: collection.updatedAt,
      markdown: document([
        `# ${collection.title}`,
        '',
        toMarkdown(collection.descriptionHtml) || false,
        collection.descriptionHtml && '',
        '## Products',
        '',
        ...formatProductList(collection.products.nodes, locale)
      ])
    }
  }

  private async getHome(locale: AgentLocale) {
    const data = await this.query(locale.code, `#graphql
      query AgentHome($language: LanguageCode, $country: CountryCode)
      @inContext(language: $language, country: $country) {
        shop {
          name
          description
        }
        localization {
          country {
            isoCode
            name
            currency {
              isoCode
            }
          }
        }
        collections(first: 50) {
          nodes {
            handle
            title
          }
        }
      }
    `)

    if (!data) return null

    const { country } = data.localization
    const name = shopName || data.shop.name

    return {
      title: name,
      description: data.shop.description ?? undefined,
      markdown: document([
        `# ${name}`,
        '',
        data.shop.description && `> ${data.shop.description}`,
        data.shop.description && '',
        `Prices on this version of the store are in ${country.currency.isoCode} for ${countryName(country)}.`,
        '',
        '## Collections',
        '',
        `- [All products](${locale.prefix}/collections/all)`,
        ...data.collections.nodes.map(collection => `- [${escapeLinkText(collection.title)}](${locale.prefix}/collections/${collection.handle})`),
        '',
        '## Markets',
        '',
        'Every page is available in each market under its locale prefix, with that market\'s language, prices and availability.',
        '',
        ...getMarkets().map(({ code, prefix }) => `- [${code}](${prefix || '/'})`)
      ])
    }
  }

  // `/search.md?q=hoodie` lists the products the search page shows for `hoodie`, most relevant first
  private async getSearch(locale: AgentLocale, q?: string | null) {
    // Line breaks would end the heading the term is written into
    const term = (q ?? '').replace(/\s+/g, ' ').trim()

    if (!term) {
      return {
        title: 'Search',
        markdown: document([
          '# Search',
          '',
          `Add the terms to search for in \`q\`, like \`${locale.prefix}/search.md?q=hoodie\`.`
        ])
      }
    }

    const data = await this.query(locale.code, `#graphql
      query AgentSearch($term: String!, $language: LanguageCode, $country: CountryCode)
      @inContext(language: $language, country: $country) {
        localization {
          country {
            isoCode
            name
            currency {
              isoCode
            }
          }
        }
        search(query: $term, types: [PRODUCT], first: 100, sortKey: RELEVANCE) {
          totalCount
          nodes {
            ... on Product {
              ...AgentProductListFields
            }
          }
        }
      }
    `, { term })

    if (!data) return null

    const { country } = data.localization
    const products = data.search.nodes.filter((node): node is Product => 'priceRange' in node)
    const { totalCount } = data.search

    return {
      title: `Results for “${term}”`,
      markdown: document([
        `# Results for “${term}”`,
        '',
        totalCount
          ? `${totalCount} ${totalCount === 1 ? 'product matches' : 'products match'}, priced in ${country.currency.isoCode} for ${countryName(country)}.${totalCount > products.length ? ` The ${products.length} most relevant are listed.` : ''}`
          : `No products match. Browse [all products](${locale.prefix}/collections/all) instead.`,
        '',
        ...formatProductList(products, locale)
      ])
    }
  }

  private async getPage(locale: AgentLocale, handle: string) {
    const data = await this.query(locale.code, `#graphql
      query AgentPage($handle: String!, $language: LanguageCode, $country: CountryCode)
      @inContext(language: $language, country: $country) {
        page(handle: $handle) {
          title
          body
          updatedAt
          seo {
            description
          }
        }
      }
    `, { handle })

    const page = data?.page

    if (!page) return null

    return {
      title: page.title,
      description: page.seo?.description ?? undefined,
      updatedAt: page.updatedAt,
      markdown: document([`# ${page.title}`, '', toMarkdown(page.body)])
    }
  }

  private async getPolicy(locale: AgentLocale, handle: string) {
    const data = await this.query(locale.code, `#graphql
      query AgentPolicies($language: LanguageCode, $country: CountryCode)
      @inContext(language: $language, country: $country) {
        shop {
          ...ShopPoliciesFields
        }
      }
    `)

    const policy = flattenPolicies(data?.shop).find(policy => policy.handle === handle)

    if (!policy) return null

    return {
      title: policy.title,
      markdown: document([`# ${policy.title}`, '', toMarkdown(policy.body)])
    }
  }

  private async getArticle(locale: AgentLocale, blogHandle: string, articleHandle: string) {
    const data = await this.query(locale.code, `#graphql
      query AgentArticle($blogHandle: String!, $articleHandle: String!, $language: LanguageCode, $country: CountryCode)
      @inContext(language: $language, country: $country) {
        blog(handle: $blogHandle) {
          articleByHandle(handle: $articleHandle) {
            title
            contentHtml
            publishedAt
            authorV2 {
              name
            }
            seo {
              description
            }
          }
        }
      }
    `, { blogHandle, articleHandle })

    const article = data?.blog?.articleByHandle

    if (!article) return null

    return {
      title: article.title,
      description: article.seo?.description ?? undefined,
      updatedAt: article.publishedAt,
      markdown: document([
        `# ${article.title}`,
        '',
        `Published on ${article.publishedAt.slice(0, 10)}${article.authorV2?.name ? ` by ${article.authorV2.name}` : ''}.`,
        '',
        toMarkdown(article.contentHtml)
      ])
    }
  }

  private async getBlog(locale: AgentLocale, handle: string) {
    const data = await this.query(locale.code, `#graphql
      query AgentBlog($handle: String!, $language: LanguageCode, $country: CountryCode)
      @inContext(language: $language, country: $country) {
        blog(handle: $handle) {
          title
          seo {
            description
          }
          articles(first: 100, sortKey: PUBLISHED_AT, reverse: true) {
            nodes {
              handle
              title
              publishedAt
            }
          }
        }
      }
    `, { handle })

    const blog = data?.blog

    if (!blog) return null

    return {
      title: blog.title,
      description: blog.seo?.description ?? undefined,
      markdown: document([
        `# ${blog.title}`,
        '',
        ...blog.articles.nodes.map(article => `- [${escapeLinkText(article.title)}](${locale.prefix}/blogs/${handle}/${article.handle}), ${article.publishedAt.slice(0, 10)}`)
      ])
    }
  }

  // The index of `/blogs`, with the article counts of the page. Past one page of articles the count shows as "24+"
  private async getBlogs(locale: AgentLocale) {
    const data = await this.query(locale.code, `#graphql
      query AgentBlogs($language: LanguageCode, $country: CountryCode)
      @inContext(language: $language, country: $country) {
        blogs(first: 50) {
          nodes {
            handle
            title
            articles(first: 24) {
              pageInfo {
                hasNextPage
              }
              nodes {
                id
              }
            }
          }
        }
      }
    `)

    if (!data) return null

    const articleCount = ({ articles }: typeof data.blogs.nodes[number]) => articles.pageInfo.hasNextPage
      ? `${articles.nodes.length}+ articles`
      : `${articles.nodes.length || 'No'} article${articles.nodes.length === 1 ? '' : 's'}`

    return {
      title: 'Blogs',
      description: 'Stories and news from our store.',
      markdown: document([
        '# Blogs',
        '',
        'Stories and news from our store.',
        '',
        ...data.blogs.nodes.map(blog => `- [${escapeLinkText(blog.title)}](${locale.prefix}/blogs/${blog.handle}): ${articleCount(blog)}`)
      ])
    }
  }
}
