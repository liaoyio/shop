import { defineComarkPlugin, parseMarkdown } from 'comark/parse'
import html from 'comark/plugins/html'
import security from 'comark/plugins/security'
import { flattenPolicies } from '@/lib/shopify/policy'
import { HttpError } from '@/server/request'
import { storefront } from './storefront'
import { cached } from '@/server/cache'
import type { HtmlQuery } from '@/lib/shopify/functions'

const BLOCK = '(?:address|blockquote|div|dl|figure|h[1-6]|hr|iframe|li|link|meta|ol|p|script|section|style|table|tbody|td|th|thead|tr|ul)'
const BLOCK_OPEN = new RegExp(`\\s*(<${BLOCK}[\\s>/])`, 'gi')
const BLOCK_CLOSE = new RegExp(`(</${BLOCK}>)\\s*`, 'gi')

// Comark parses the HTML as markdown, so the editor's output is reshaped first, outside of `<pre>` blocks:
// indented lines would become code blocks, and blocks or text that aren't separated by a blank line
// would end up nested in a single paragraph, which the browser splits and hydration then fails
const shopify = defineComarkPlugin(() => ({
  name: 'shopify',
  pre(state) {
    state.markdown = state.markdown
      .split(/(<pre[\s\S]*?<\/pre>)/i)
      .map((part, index) => index % 2
        ? part
        : part
            .replace(/^[ \t]+/gm, '')
            .replace(BLOCK_OPEN, '\n\n$1')
            .replace(BLOCK_CLOSE, '$1\n\n'))
      .join('')
  }
}))

export async function readHtml(input: HtmlQuery) {
  const { type, handle, language, country } = input
  const blog = type === 'article' ? input.blog : undefined
  const client = storefront.forMarket((language + '-' + country).toLowerCase())
  return cached(['shopify-html', type, blog || '', handle, language, country], { maxAge: 60 }, async () => {
    let source: string | null | undefined

    if (type === 'page') {
      const { data } = await client.query(`#graphql
        query ShopifyHtmlPage($handle: String!, $language: LanguageCode, $country: CountryCode)
        @inContext(language: $language, country: $country) {
          page(handle: $handle) {
            body
          }
        }
      `, { variables: { handle } })

      source = data?.page?.body
    } else if (type === 'article') {
      const { data } = await client.query(`#graphql
        query ShopifyHtmlArticle($blog: String!, $handle: String!, $language: LanguageCode, $country: CountryCode)
        @inContext(language: $language, country: $country) {
          blog(handle: $blog) {
            articleByHandle(handle: $handle) {
              contentHtml
            }
          }
        }
      `, { variables: { blog, handle } })

      source = data?.blog?.articleByHandle?.contentHtml
    } else {
      const { data } = await client.query(`#graphql
        query ShopifyHtmlPolicies($language: LanguageCode, $country: CountryCode)
        @inContext(language: $language, country: $country) {
          shop {
            ...ShopPoliciesFields
          }
        }
      `)

      source = flattenPolicies<{ handle: string, body: string }>(data?.shop).find(policy => policy.handle === handle)?.body
    }

    if (source == null) throw new HttpError(404, 'Not found')

    return parseMarkdown(source, {
      registerDefaultPlugins: false,
      autoClose: false,
      plugins: [
        shopify(),
        html(),
        // Shopify pages can embed the scripts and stylesheets of apps, like the data sharing opt-out form
        security({ blockedTags: ['script', 'style', 'link', 'meta'] })
      ]
    })
  })
}
