import { normalizeCollectionSearch } from '@shopify/hydrogen'
import type { Article, Blog, ShopPolicy } from '@shopify/hydrogen/storefront-api-types'
import { BLOGS_QUERY, BLOG_QUERY, BLOG_ARTICLE_QUERY } from '@/graphql/blog'
import { PAGE_QUERY } from '@/graphql/page'
import { POLICIES_QUERY } from '@/graphql/policy'
import { flattenPolicies } from '@/lib/shopify/policy'
import { cursorPage } from '@/lib/browse'
import { missingResource } from '@/lib/not-found'
import { translator } from '@/i18n'
import type { LoaderContext } from '@/lib/shop'
import { storefront } from '@/lib/shopify/storefront'
import { queryHtml } from '@/lib/shopify/functions'

type Policy = Pick<ShopPolicy, 'id' | 'title' | 'handle'>
type RelatedArticle = Pick<Article, 'id' | 'title' | 'handle' | 'publishedAt' | 'excerpt'>
type BlogSummary = Pick<Blog, 'id' | 'title' | 'handle'> & {
  articles: { nodes: { id: string }[], pageInfo: { hasNextPage: boolean } }
}

async function request(locale: string, query: string, variables = {}) {
  const { data } = await storefront.query(query, { locale, variables, cache: 'long' })
  return data
}

export async function loadBlogs(locale: string) {
  const t = translator(locale)
  const { blogs } = await request(locale, BLOGS_QUERY, { first: 50, articles: 24 })
  return {
    blogs: blogs.nodes as BlogSummary[],
    seo: { title: t('blogs.title'), description: t('blogs.description') },
  }
}

export async function loadBlog(locale: string, blogHandle: string, search: string) {
  const t = translator(locale)
  const dataSearch = normalizeCollectionSearch(search)
  const { blog } = await request(locale, BLOG_QUERY, { handle: blogHandle, ...cursorPage(new URLSearchParams(dataSearch), 10) })
  if (!blog) throw await missingResource(locale, 'blog')
  return {
    blogHandle, blog, dataSearch,
    seo: { title: blog.seo?.title || blog.title, description: blog.seo?.description || t('seo.description') },
  }
}

export async function loadArticle(ctx: LoaderContext, blogHandle: string, articleHandle: string) {
  const { locale, language, country, t } = ctx
  const { blog } = await request(locale, BLOG_ARTICLE_QUERY, { handle: blogHandle, article: articleHandle })
  const article = blog?.articleByHandle
  if (!article) throw await missingResource(locale, 'article')
  const articles: RelatedArticle[] = blog.articles.nodes
  const more = articles.filter(item => item.handle !== articleHandle).slice(0, 2)
  const url = ctx.origin + ctx.path(ctx.pathname)
  const author = article.authorV2?.name?.trim()
  const description = article.seo?.description || article.excerpt || undefined
  return {
    blogTitle: blog.title, blogHandle, article, more,
    body: await queryHtml({ data: { type: 'article', handle: articleHandle, blog: blogHandle, language, country } }),
    seo: {
      title: article.seo?.title || article.title,
      description: description || t('seo.description'),
      image: article.image?.url, type: 'article' as const,
      jsonLd: [{
        '@type': 'BlogPosting', '@id': url + '#article', url, mainEntityOfPage: url,
        headline: article.title, description, image: article.image?.url,
        datePublished: article.publishedAt, inLanguage: new Intl.Locale(locale).toString(),
        author: author ? { '@type': 'Person', name: author } : undefined,
        publisher: { '@id': ctx.origin + '/#organization' },
      }],
    },
  }
}

export async function loadPage({ locale, language, country, t }: LoaderContext, handle: string) {
  const { page } = await request(locale, PAGE_QUERY, { handle })
  if (!page) throw await missingResource(locale)
  return {
    page,
    body: await queryHtml({ data: { type: 'page', handle, language, country } }),
    seo: {
      title: page.seo?.title || page.title,
      description: page.seo?.description || page.bodySummary || t('seo.description'),
    },
  }
}

export async function loadPolicy({ locale, language, country, t }: LoaderContext, handle: string) {
  const policies = flattenPolicies<Policy>((await request(locale, POLICIES_QUERY)).shop)
  const policy = policies.find(item => item.handle === handle)
  if (!policy) throw await missingResource(locale, 'policy')
  return {
    policy, policies,
    body: await queryHtml({ data: { type: 'policy', handle, language, country } }),
    seo: { title: policy.title, description: t('policies.description') },
  }
}
