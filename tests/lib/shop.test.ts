import { globSync, readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/config', () => ({
  shopName: 'TanStack Start Shop',
  markets: [
    { code: 'en-ca', language: 'EN', country: 'CA', name: 'English' },
    { code: 'fr-ca', language: 'FR', country: 'CA', name: 'Français' },
    { code: 'fr-fr', language: 'FR', country: 'FR', name: 'Français' },
    { code: 'de-de', language: 'DE', country: 'DE', name: 'Deutsch' },
    { code: 'it-it', language: 'IT', country: 'IT', name: 'Italiano' },
    { code: 'es-es', language: 'ES', country: 'ES', name: 'Español' }
  ],
  defaultLocale: 'en-ca'
}))
import { translator } from '@/i18n'
import { contextFor } from '@/lib/shop'
import { parseSearch, stringifySearch, localizedPath, resolvePath, marketPath } from '@/lib/urls'
import { metadata } from '@/lib/seo'
import { compose } from '@/graphql/compose'

describe('storefront URLs', () => {
  it('round-trips repeated keys, literal plus signs and strings that resemble JSON', () => {
    const search = '?q=001&filter.v.option.color=Red&filter.v.option.color=Blue&size=08%2B&active=false'
    const data = parseSearch(search)
    expect(data.q).toBe('001')
    expect(data['filter.v.option.color']).toEqual(['Red', 'Blue'])
    expect(stringifySearch(data)).toBe(search)
  })
  it('preserves the product selection and hash but removes market-specific cursors and filters', () => {
    expect(marketPath('fr-ca','/products/shirt','?Size=M&after=a&before=b&filter.x=a&filter.x=b&sort_by=title','#details'))
      .toBe('/fr-ca/products/shirt?Size=M&sort_by=title#details')
    expect(localizedPath('en-ca','/')).toBe('/')
    expect(localizedPath('fr-ca','/')).toBe('/fr-ca')
    expect(localizedPath('fr-ca','https://example.org')).toBe('https://example.org')
  })
  it('resolves only configured markets, keeping department and article handles', () => {
    expect(resolvePath('/fr-ca/collections/men/shoes')).toMatchObject({locale:'fr-ca', pathname:'/collections/men/shoes'})
    expect(resolvePath('/en-gb/cart').pathname).toBe('/en-gb/cart')
    expect(resolvePath('/de-de/blogs/news/example')).toMatchObject({locale:'de-de',pathname:'/blogs/news/example'})
  })
  it('uses a country-specific alternate and safely embeds structured data', () => {
    const ctx = contextFor({ origin: 'https://store.example', locale: 'fr-ca' }, '/products/shirt', '?Size=M')
    const seo = metadata(ctx,{ title:'Shirt',jsonLd:[{ name:'</script><script>' }] })
    expect(seo.links).toContainEqual({rel:'canonical',href:'https://store.example/fr-ca/products/shirt'})
    expect(seo.links).toContainEqual({rel:'alternate',hrefLang:'fr',href:'https://store.example/fr-fr/products/shirt'})
    expect(seo.links).toContainEqual({rel:'alternate',hrefLang:'x-default',href:'https://store.example/products/shirt'})
    expect(seo.scripts[0].children).not.toContain('</script>')
  })
})

it.each(globSync('src/i18n/locales/*.json'))('uses the dictionary and plural forms from %s', file => {
  const t = translator(basename(file, '.json') + '-ca')
  expect(t('cart.title')).toBe(JSON.parse(readFileSync(file, 'utf8')).cart.title)
  expect(t('cart.openCount', 1)).toContain('1')
  expect(t('cart.openCount', 2)).toContain('2')
})

it('falls back to English for a language without a dictionary', () => {
  expect(translator('zz-zz')('cart.title')).toBe(translator('en-ca')('cart.title'))
})

it('appends transitive fragments exactly once', () => {
  const query = compose('query Test { products(first: 1) { ...ProductConnectionFields } }')
  expect(query).toContain('fragment ProductFields on Product')
  expect(query.match(/fragment ImageFields on/g)).toHaveLength(1)
  expect(compose(query)).toBe(query)
  expect(() => compose('query Test { ...MissingFields }')).toThrow('MissingFields')
})
