import { defaultLocale, markets, shopName, siteUrl } from '@/lib/config'
import { getRequestContext } from '@/server/request'
import { storefront, type RequestStorefront } from '@/server/shopify/storefront'
import { Catalog, escapeLinkText, toMarkdown } from './catalog'
import { agents, classify, methodNotAllowed } from '@/server/http'
import { openApi } from './openapi'
import { guide } from './guide'

const markdownType = 'text/markdown; charset=utf-8'
const plain = 'text/plain; charset=utf-8'
const apiType = 'application/vnd.oai.openapi+json'
const linkType = 'application/linkset+json'
function twin(route: string) {
  if (route === '/') return '/index.md'
  if (markets.some(m => m.code !== defaultLocale && route === '/' + m.code)) return route + '/index.md'
  return route + '.md'
}

export function links(site: string, path: string) {
  return [
    `<${site}${twin(path)}>; rel="alternate"; type="text/markdown"`,
    `<${site}/llms.txt>; rel="describedby"; type="text/plain"`,
    `<${site}/sitemap.xml>; rel="sitemap"; type="application/xml"`,
    `<${site}/sitemap.md>; rel="sitemap"; type="text/markdown"`,
    `<${site}/openapi.json>; rel="service-desc"; type="${apiType}"; anchor="${site}/"`,
    `<${site}/.well-known/api-catalog>; rel="api-catalog"; type="${linkType}"`
  ].join(', ')
}

function robots(site: string, preview: boolean) {
  if (preview) return 'User-agent: *\nDisallow: /\n'
  const disallow = ['/cart', '/account', '/search', '/checkout', '/discount/', '/collections/*sort_by*', '/collections/*filter*&*filter*']
  const prefixes = markets.map(m => m.code === defaultLocale ? '' : '/' + m.code)
  const block = (patterns: string[]) => prefixes.flatMap(prefix => patterns.map(path => 'Disallow: ' + prefix + path))
  return [
    'User-agent: *', ...block(disallow), '',
    'User-agent: AdsBot-Google', ...block(disallow.slice(0, 3)), '',
    ...agents.map(agent => 'User-agent: ' + agent), 'Content-Signal: search=yes, ai-train=yes, ai-input=yes',
    ...block(disallow), '',
    'Sitemap: ' + site + '/sitemap_index.xml', ''
  ].join('\n')
}

function resources(site: string) {
  return `## Agent resources\n\n- [API catalog](${site}/.well-known/api-catalog)\n- [OpenAPI](${site}/openapi.json)\n- [Store guide](${site}/llms.txt)\n- [Full catalog](${site}/llms-full.txt)`
}

const absolute = (text: string, site: string) => text.replace(/\]\(\/(?!\/)/g, '](' + site + '/')

function missing() {
  return new Response('# Page not found\n', { status: 404, headers: { 'content-type': markdownType } })
}

export async function index(site: string, path: 'guide' | 'full' | 'map') {
  const catalog = new Catalog(storefront)
  const pages = await catalog.list()
  if (path === 'full') {
    const results: string[] = []
    let offset = 0
    // Limit fan-out so the Worker can keep streaming other requests while Shopify answers.
    await Promise.all(Array.from({ length: Math.min(4, pages.length) }, async () => {
      while (offset < pages.length) {
        const i = offset++
        const entry = pages[i]
        // The index already contains the full policy bodies.
        const text = 'body' in entry && typeof entry.body === 'string'
          ? '# ' + entry.title + '\n\n' + toMarkdown(entry.body)
          : (await catalog.get(entry.route))?.markdown
        if (text) results[i] = absolute(text, site)
      }
    }))
    return new Response(['# Full catalog', guide(site), ...results.filter(Boolean)].join('\n\n'), { headers: { 'content-type': plain } })
  }
  const map = path === 'map'
  const lines = map ? ['# ' + shopName + ' Sitemap'] : [
    '# ' + shopName, '', '> Every product, collection, page and policy is available as markdown.',
    '', guide(site), '', resources(site)
  ]
  let section = ''
  for (const page of pages) {
    if (section !== page.section) {
      section = page.section
      lines.push('', '## ' + section, '')
    }
    const href = site + encodeURI(map ? '/raw' + twin(page.route) : page.route)
    const summary = !map && 'description' in page && page.description ? ': ' + page.description : ''
    lines.push(`- [${escapeLinkText(page.title)}](${href})${summary}`)
  }
  return new Response(lines.join('\n') + '\n', { headers: { 'content-type': map ? markdownType : plain } })
}

export function robotsFile(site: string) {
  return new Response(robots(site, getRequestContext().env.ENVIRONMENT === 'staging'), { headers: { 'content-type': plain } })
}

export function apiDescription(site: string) {
  return Response.json(openApi(site), { headers: { 'content-type': apiType } })
}

export function apiCatalog(site: string) {
  return Response.json({
    linkset: [{ anchor: site + '/', 'service-desc': [{ href: site + '/openapi.json', type: apiType }] }]
  }, { headers: { 'content-type': linkType } })
}

const allow = 'GET, HEAD, OPTIONS'
const options = () => new Response(null, { status: 204, headers: { allow } })

export const documentMethods = { OPTIONS: options, ANY: () => methodNotAllowed(allow) }

export const documentOrigin = () => siteUrl || getRequestContext().storefront.site

export function documentHandlers(get: (site: string) => Response | Promise<Response>) {
  return { GET: () => get(documentOrigin()), ...documentMethods }
}

export async function discovery(request: Request, client: RequestStorefront, document = classify(request)) {
  const { raw, explicit, negotiable, route } = document
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    if (!raw && !explicit) return null
    return request.method === 'OPTIONS' ? options() : methodNotAllowed(allow)
  }
  if ((raw && !explicit) || !negotiable) return missing()
  const url = new URL(request.url)
  if (!explicit && document.shared && !import.meta.env.DEV) {
    return new Response(null, { status: 307, headers: { location: '/raw' + twin(route) + url.search } })
  }

  const site = siteUrl || client.site
  let decoded: string
  try { decoded = decodeURIComponent(route.replace(/%2f/gi, '%252F')) } catch { return missing() }
  const page = await new Catalog(client).get(decoded, url.searchParams.get('q'))
  if (!page) return missing()
  const canonical = site + (route === '/' ? '' : route)
  return new Response([
    '---', 'title: ' + JSON.stringify(page.title),
    ...('description' in page && page.description ? ['description: ' + JSON.stringify(page.description)] : []),
    'canonical_url: ' + JSON.stringify(canonical), '---', absolute(page.markdown, site),
    ...(route === '/' ? ['', resources(site)] : []),
    '', '## Sitemap', '', `See the full [sitemap](${site}/sitemap.md) for all pages.`, ''
  ].join('\n'), {
    headers: { 'content-type': markdownType, link: `<${canonical}>; rel="canonical", <${canonical}>; rel="alternate"; type="text/html"` }
  })
}
