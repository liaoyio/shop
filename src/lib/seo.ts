import { defaultLocale, markets, shopName } from './config'
import { localizedPath } from './urls'
import type { LoaderContext } from './shop'

export interface Seo {
  title?: string
  description?: string | null
  image?: string | null
  type?: string
  meta?: Record<string,string>
  jsonLd?: any[]
}

export function metadata(ctx: LoaderContext, seo: Seo) {
  const { locale, origin, pathname, t, path } = ctx
  const url = origin + path(pathname)
  const title = [...new Set([seo.title, shopName])].filter(Boolean).join(' | ')
  const description = seo.description || t('seo.description')
  const alternate = new Map<string,string>()
  const defaultLanguage = defaultLocale.split('-')[0]
  for (const m of markets) {
    const language = m.language.toLowerCase()
    const href = origin + localizedPath(m.code, pathname)
    alternate.set(language + '-' + m.country, href)
    if (m.code === defaultLocale) alternate.set('x-default', href)
    if (!alternate.has(language) || m.code === defaultLocale || (language !== defaultLanguage && m.country === m.language)) alternate.set(language, href)
  }
  const graph = [
    { '@type': 'Organization', '@id': origin + '/#organization', name: shopName, description: t('seo.description'), url: origin + path('/') },
    {
      '@type': 'WebSite', '@id': origin + '/#website', name: shopName, url: origin + path('/'),
      inLanguage: new Intl.Locale(locale).toString(),
      keywords: ['Shopify storefront', 'TanStack Start', shopName, 'Shopify Storefront API', 'React'],
      publisher: { '@id': origin + '/#organization' },
      potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: origin + path('/search') + '?q={search_term_string}' }, 'query-input': 'required name=search_term_string' }
    }, ...(seo.jsonLd || [])
  ]
  return {
    meta: [
      { title }, { name: 'description', content: description }, { name: 'twitter:card', content: 'summary_large_image' },
      ...Object.entries({
        'og:title': seo.title || shopName, 'og:description': description, 'og:site_name': shopName,
        'og:url': url, 'og:image': seo.image || origin + '/shop-preview.jpg', 'og:type': seo.type || 'website',
        'og:locale': new Intl.Locale(locale).toString().replace('-', '_'), ...seo.meta
      }).map(([property, content]) => ({ property, content })),
      ...(/^\/(account|cart)(\/|$)/.test(pathname) ? [{ name: 'robots', content: 'noindex,nofollow' }] : [])
    ],
    links: [{ rel: 'canonical', href: url }, ...Array.from(alternate, ([hrefLang, href]) => ({ rel: 'alternate', hrefLang, href }))],
    scripts: [{ type: 'application/ld+json', children: JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll('<', '\\u003c') }]
  }
}
