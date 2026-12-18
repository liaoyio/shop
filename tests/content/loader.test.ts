import { describe, expect, it, vi } from 'vitest'
import type { LoaderContext } from '@/lib/shop'
import { metadata } from '@/lib/seo'
import { localizedPath } from '@/lib/urls'
import { queryHtml, queryStorefront } from '@/lib/shopify/functions'
import { loadArticle, loadBlog, loadBlogs, loadPage, loadPolicy } from '@/loaders/content'
import { BLOG_QUERY } from '@/graphql/blog'

vi.mock('@/lib/config', () => ({
  shopName: 'Test', defaultLocale: 'en-us',
  markets: [{ code: 'en-us', language: 'EN', country: 'US' }, { code: 'de-de', language: 'DE', country: 'DE' }],
}))
vi.mock('@/lib/shopify/functions', () => ({ queryHtml: vi.fn(async () => ({ nodes: [] })), queryStorefront: vi.fn() }))

function context(data: object, locale = 'de-de', pathname = '/'): LoaderContext {
  vi.mocked(queryStorefront).mockResolvedValue({ data })
  const [language, country] = locale.toUpperCase().split('-')
  return {
    pathname, origin: 'https://test.example', path: path => localizedPath(locale, path), t: key => key, menu: [],
    search: '', locale, language, country,
  }
}

describe('editorial content loaders', () => {
  it('keeps the blog index available even when the store has no blogs', async () => {
    vi.mocked(queryStorefront).mockResolvedValueOnce({ data: { blogs: { nodes: [] } } })
    const data = await loadBlogs('de-de')
    expect(data.blogs).toEqual([])
  })

  it('keeps the blog cursor and requests ten earlier articles', async () => {
    vi.mocked(queryStorefront).mockResolvedValueOnce({ data: { blog: { title: 'News' } } })
    await loadBlog('de-de', 'news', '?before=cursor')
    expect(queryStorefront).toHaveBeenCalledWith({ data: {
      query: BLOG_QUERY, locale: 'de-de', cache: 'long',
      variables: { handle: 'news', last: 10, before: 'cursor' },
    } })
  })

  it('renders the right localized article and excludes it from the two related links', async () => {
    const data = await loadArticle(context({
      blog: {
        title: 'News', articleByHandle: { title: 'First', image: { url: 'cover' }, excerpt: 'Summary' },
        articles: { nodes: ['first', 'two', 'three'].map(handle => ({ handle })) },
      },
    }), 'news', 'first')
    expect(queryHtml).toHaveBeenCalledWith({ data: { type: 'article', blog: 'news', handle: 'first', language: 'DE', country: 'DE' } })
    expect(data).toMatchObject({
      more: [{ handle: 'two' }, { handle: 'three' }],
      seo: { type: 'article', description: 'Summary', image: 'cover' },
    })
  })

  it.each(['en-us', 'de-de'])('links the article to its %s canonical page and omits unavailable authors', async locale => {
    const german = locale === 'de-de'
    const article = { title: 'First', publishedAt: '2026-01-05T10:00:00Z', authorV2: german ? { name: 'Mia' } : null }
    const ctx = context({ blog: { title: 'News', articleByHandle: article, articles: { nodes: [] } } }, locale, '/blogs/news/first')
    const data = await loadArticle(ctx, 'news', 'first')
    const head = metadata(ctx, data.seo)
    const graph = JSON.parse(head.scripts[0].children)['@graph']
    const post = graph.find((node: { '@type': string }) => node['@type'] === 'BlogPosting')
    const canonical = head.links.find(link => link.rel === 'canonical')?.href
    expect(canonical).toBe(ctx.origin + (german ? '/de-de' : '') + ctx.pathname)
    expect(post).toMatchObject({
      headline: article.title, datePublished: article.publishedAt, url: canonical, mainEntityOfPage: canonical,
      inLanguage: german ? 'de-DE' : 'en-US', publisher: { '@id': ctx.origin + '/#organization' },
    })
    if (german) expect(post.author).toEqual({ '@type': 'Person', name: 'Mia' })
    else expect(post).not.toHaveProperty('author')
  })

  it('uses the handle from the policy route and keeps only published links', async () => {
    const refundPolicy = { id: '42', title: 'Refunds', handle: 'refund' }
    const data = await loadPolicy(context({ shop: { refundPolicy, shippingPolicy: null } }), 'refund')
    expect(data).toMatchObject({ policies: [refundPolicy], seo: { title: 'Refunds' } })
    expect(queryHtml).toHaveBeenCalledWith({ data: { type: 'policy', handle: 'refund', language: 'DE', country: 'DE' } })
  })

  it('returns 404 for missing pages, policies, blogs and articles', async () => {
    const ctx = context({ page: null, shop: { refundPolicy: null }, blog: null })
    await expect(loadPage(ctx, 'info')).rejects.toMatchObject({ isNotFound: true })
    await expect(loadPolicy(ctx, 'refund')).rejects.toMatchObject({ isNotFound: true })
    await expect(loadBlog(ctx.locale, 'news', '')).rejects.toMatchObject({ isNotFound: true })
    await expect(loadArticle(context({ blog: { articleByHandle: null } }), 'news', 'first'))
      .rejects.toMatchObject({ isNotFound: true })
  })

  it('propagates body failures to the page route', async () => {
    vi.mocked(queryHtml).mockRejectedValueOnce(new Error('Body unavailable'))
    await expect(loadPage(context({ page: { title: 'Info' } }), 'info')).rejects.toThrow('Body unavailable')
  })
})
