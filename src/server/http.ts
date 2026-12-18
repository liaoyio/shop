import { catalogHeaders } from '@/lib/cache'
import { localized } from '@/server/shopify/market'
import type { Bindings, RequestContext } from './context'

export const agents = [
  'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'Claude-Web', 'anthropic-ai',
  'GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'Google-Extended', 'Google-CloudVertexBot',
  'Meta-ExternalAgent', 'Meta-ExternalFetcher', 'PerplexityBot', 'Perplexity-User',
  'MistralAI-User', 'DuckAssistBot', 'YouBot', 'DeepSeekBot', 'Amazonbot', 'cohere-ai',
  'AI2Bot', 'Applebot-Extended', 'Bytespider', 'CCBot', 'Diffbot', 'FirecrawlAgent'
]

export function prefersMarkdown(headers: Headers) {
  const ua = (headers.get('user-agent') || '').toLowerCase()
  const accepts = new Map<string, number>()
  for (const entry of headers.get('accept')?.toLowerCase().split(',') || []) {
    const [type, ...params] = entry.trim().split(';')
    const q = Number(params.find(p => p.trim().startsWith('q='))?.split('=')[1] ?? 1)
    const quality = Number.isNaN(q) ? 1 : Math.min(q, 1)
    accepts.set(type.trim(), Math.max(quality, accepts.get(type.trim()) || 0))
  }
  const wildcard = accepts.get('text/*') ?? accepts.get('*/*') ?? 0
  const html = accepts.get('text/html') ?? wildcard
  const markdown = accepts.get('text/markdown')
  if (markdown !== undefined) return markdown > 0 && markdown >= html
  return agents.some(name => ua.includes(name.toLowerCase())) || (!html && wildcard > 0)
}

const catalogPage = /^\/(?:$|(?:products|collections|pages|policies)\/[^/]+$|blogs(?:\/[^/]+){0,2}$|search$)/
const documents = new Set(['/llms.txt', '/llms-full.txt', '/openapi.json', '/sitemap.md', '/.well-known/api-catalog'])

export function classify(request: Request) {
  const { pathname } = new URL(request.url)
  const path = pathname.replace(/\/$/, '') || '/'
  const raw = path.startsWith('/raw/')
  const explicit = path.endsWith('.md') && path !== '/sitemap.md'
  const resource = explicit ? path.slice(raw ? 4 : 0, -3) : path
  const { prefix, path: localPath } = localized(resource)
  const home = explicit && localPath === '/index'
  const route = home ? prefix || '/' : resource
  const page = home ? '/' : localPath
  const negotiable = catalogPage.test(page)
  const markdown = explicit || (negotiable && prefersMarkdown(request.headers))
  const collectionType = /^\/collections\/[^/]+\/[^/]+$/.test(page) && !explicit
  // 公开页面只按网址和内容格式渲染，进入缓存前统一移除访客 Cookie。
  const shared = (request.method === 'GET' || request.method === 'HEAD')
    && !request.headers.has('authorization') && !request.headers.has('shopify-storefront-consent-management')
    && (((negotiable || collectionType) && page !== '/search') || documents.has(path) || path === '/api/shopify-html')
  return { path, markdown, negotiable, route, shared, raw, explicit }
}

export function stripCookies(request: Request) {
  const headers = new Headers(request.headers)
  headers.delete('cookie')
  return new Request(request, { headers })
}

export function privateHeaders(headers: Headers) {
  for (const name of ['Cloudflare-CDN-Cache-Control', 'CDN-Cache-Control', 'Surrogate-Control']) headers.delete(name)
  headers.set('Cache-Control', 'private, no-store')
}

// 发布切换时，部分请求可能仍命中上一版 HTML。绕过缓存，用当前入口重新渲染。
export async function currentRelease(response: Response, env: Bindings, render: () => Promise<Response>) {
  const version = response.headers.get('X-Shop-Version')
  if (response.status === 200 && env.CF_VERSION_METADATA && version !== env.CF_VERSION_METADATA.id) {
    await response.body?.cancel()
    return render()
  }
  if (!version || env.ENVIRONMENT === 'staging') return response
  const result = new Response(response.body, response)
  result.headers.delete('X-Shop-Version')
  return result
}

export async function finish(response: Response, ctx: RequestContext) {
  const { status } = response
  const { markdown } = ctx.document
  const headers = new Headers(response.headers)
  if (ctx.env.ENVIRONMENT === 'staging') {
    headers.set('X-Robots-Tag', 'noindex, nofollow')
    if (ctx.env.CF_VERSION_METADATA) headers.set('X-Shop-Version', ctx.env.CF_VERSION_METADATA.id)
  }
  await ctx.customer.commit(headers)
  await ctx.storefront.applyResponseHeaders(headers, status)
  const privateResponse = ['Cache-Control', 'CDN-Cache-Control', 'Cloudflare-CDN-Cache-Control']
    .some(name => /\b(?:private|no-store)\b/i.test(headers.get(name) || ''))
  if (!ctx.shared || status !== 200 || headers.has('set-cookie') || privateResponse) {
    privateHeaders(headers)
  } else if (!headers.has('cache-control')) {
    const pricing = markdown && /^\/(products|collections)\//.test(localized(ctx.document.route).path)
    const defaults = pricing ? catalogHeaders() : {
      'Cache-Control': 'public, max-age=120',
      'Cloudflare-CDN-Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400, stale-if-error=0'
    }
    for (const [key, value] of Object.entries(defaults)) {
      if (!headers.has(key)) headers.set(key, value)
    }
  }
  return new Response(ctx.request.method === 'HEAD' ? null : response.body, { status, statusText: response.statusText, headers })
}

export function methodNotAllowed(allow: string) {
  return new Response(null, { status: 405, headers: { allow } })
}
