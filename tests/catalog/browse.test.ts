import { beforeEach, describe, expect, it, vi } from 'vitest'
import { parseCollectionParams } from '@shopify/hydrogen'
import { parseSearch, stringifySearch } from '@/lib/urls'
import type { LoaderContext } from '@/lib/shop'
import { filterChips, filterSearch, resultCount, sortOptions } from '@/lib/browse'
import { loadCollection, loadHome, loadSearch } from '@/loaders/catalog'
import type { Listing } from '@/types/catalog'
import { queryStorefront } from '@/lib/shopify/functions'
import { mergePages } from '@/components/Pagination'
import { ALL_PRODUCTS_QUERY, COLLECTION_QUERY, STORE_COLLECTIONS_QUERY } from '@/graphql/collection'
import { HOME_QUERY } from '@/graphql/home'
import { SEARCH_RESULTS_QUERY } from '@/graphql/search'

vi.mock('@/lib/config', () => ({ shopName: 'Test', markets: [], defaultLocale: 'en-us' }))
vi.mock('@/lib/shopify/functions', () => ({ queryStorefront: vi.fn() }))

const t = (key: string) => key
const colors = {
  type: 'LIST', label: 'Color', id: 'filter.v.option.Color',
  values: ['Red', 'Blue'].map(label => ({ label, count: 1, input: JSON.stringify({ variantOption: { name: 'Color', value: label } }) })),
}
const pageInfo = { hasNextPage: true, hasPreviousPage: false, startCursor: 'start', endCursor: 'cursor' }
const listing: Listing = {
  handle: 'search:001', pathname: '/search', term: '001', nodes: [{ id: '1' }], pageInfo,
  filters: [colors, { type: 'PRICE_RANGE', label: 'Price', values: [] }],
  dataSearch: 'q=001&filter.v.price.lte=80&after=cursor',
}
const options = sortOptions(t, listing.handle)
const context = (props: Partial<LoaderContext> = {}): LoaderContext => ({
  pathname: '/', search: '', path: url => url, t, origin: 'https://test.example',
  language: 'EN', country: 'US', locale: 'en-us', menu: [], ...props,
})

describe('collection URLs', () => {
  it('keeps repeated values, numeric-looking terms and zero price through the router', () => {
    const search = filterSearch(listing, options, { filters: { color: ['RED', 'blue'] }, minPrice: 0, sort: 'price-descending' })
    const params = new URLSearchParams(stringifySearch(parseSearch(search)))
    expect(params.get('q')).toBe('001')
    expect(params.getAll(colors.id)).toEqual(['Red', 'Blue'])
    expect(params.get('filter.v.price.gte')).toBe('0')
    expect(params.has('filter.v.price.lte')).toBe(false)
    expect(params.has('after')).toBe(false)
    expect(parseCollectionParams(params)).toMatchObject({ sortKey: 'PRICE', reverse: true })
  })

  it('removes the right chip while preserving other values, search and sort', () => {
    const dataSearch = 'q=Red&filter.v.option.Color=Red&filter.v.option.Color=Blue&sort_by=price-ascending&before=a'
    const { filters } = parseCollectionParams(new URLSearchParams(dataSearch))
    const chips = filterChips(filters, { ...listing, dataSearch }, 'en-us', t)
    expect(parseSearch(chips.find(item => item.label === 'Blue')!.search)).toEqual({
      q: 'Red', 'filter.v.option.Color': 'Red', sort_by: 'price-ascending',
    })
  })

  it('clears filters independently of sort and rejects invalid tool selections', () => {
    const data = { ...listing, dataSearch: listing.dataSearch + '&sort_by=price-ascending' }
    expect(filterSearch(data, options, { filters: {} })).toBe('?q=001&sort_by=price-ascending')
    expect(filterSearch(data, options, { sort: 'relevance' })).toBe('?q=001&filter.v.price.lte=80')
    expect(() => filterSearch(listing, options, { sort: 'title-descending' })).toThrow(/sort/)
    expect(() => filterSearch(listing, options, { filters: { Color: ['Pink'] } })).toThrow(/Pink/)
    expect(() => filterSearch({ ...listing, filters: [] }, options, { maxPrice: 1 })).toThrow(/price/)
  })

  it('only uses the availability count when it describes the whole displayed set', () => {
    const availability = { id: 'filter.v.availability', values: [{ count: 42, input: '{"available":true}' }] }
    const data = { ...listing, dataSearch: 'filter.v.availability=1', filters: [availability] }
    expect(resultCount(data)).toBe(42)
    expect(resultCount({ ...data, clientFiltered: true })).toBeUndefined()
    expect(resultCount({ ...data, clientFiltered: true, pageInfo: { ...pageInfo, hasNextPage: false } })).toBe(1)
    expect(resultCount({ ...data, totalCount: 0 })).toBe(0)
  })

  it('merges adjacent pages in either direction and resets across scopes or filters', () => {
    const first = { ...listing, scope: 'en-us:search', dataSearch: 'q=001' }
    const second = {
      ...first, nodes: [{ id: '1' }, { id: '2' }], dataSearch: 'q=001&after=cursor',
      pageInfo: { startCursor: 'next-start', endCursor: 'end', hasNextPage: false, hasPreviousPage: true },
    }
    const joined = mergePages(first, second)
    expect(joined.nodes).toEqual(second.nodes)
    expect(joined.pageInfo).toEqual({ startCursor: 'start', endCursor: 'end', hasNextPage: false, hasPreviousPage: false })
    expect(mergePages(second, { ...first, dataSearch: 'q=001&before=next-start' }).pageInfo).toEqual(joined.pageInfo)
    expect(mergePages({ ...first, scope: 'fr-ca:search' }, second)).toEqual(second)
    expect(mergePages({ ...first, dataSearch: 'q=002' }, second)).toEqual(second)
  })
})

describe('Shopify loaders', () => {
  const request = vi.mocked(queryStorefront)
  beforeEach(() => { request.mockReset() })

  it('skips blank searches and limits Storefront search to relevance or price', async () => {
    request.mockResolvedValue({ data: {
      localization: { country: { currency: { isoCode: 'USD' } } },
      search: { productFilters: [], pageInfo, totalCount: 0, nodes: [{ __typename: 'Article' }] },
    } })
    expect((await loadSearch('en-us', '?q=+')).listing).toBeUndefined()
    expect(request).not.toHaveBeenCalled()
    const { listing: results } = await loadSearch('en-us', '?q=Snow&sort_by=title-descending&before=start')
    expect(request).toHaveBeenCalledWith({ data: {
      query: SEARCH_RESULTS_QUERY, locale: 'en-us',
      variables: { term: 'Snow', sortKey: 'RELEVANCE', reverse: false, last: 12, before: 'start', filters: [] },
      cache: 'short',
    } })
    expect(results?.nodes).toEqual([])
  })

  it('keeps only valid tabs and falls back to best-selling for unsupported all-products sorts', async () => {
    request.mockImplementation(async ({ data: { query } }) => query === STORE_COLLECTIONS_QUERY
      ? { data: { collections: { nodes: ['frontpage', 'featured', 'men', 'shoes'].map(handle => ({ handle, title: handle })) } } }
      : { data: { products: { edges: [], pageInfo } } })
    const result = await loadCollection(context({
      search: '?sort_by=created-descending',
      menu: [{ label: 'Men', to: '/collections/men', handle: 'men', kind: 'collection', children: [] }],
    }), 'all')
    expect(result.tabs.map(tab => tab.to)).toEqual(['/collections/all', '/collections/shoes'])
    expect(request).toHaveBeenCalledWith({ data: {
      query: ALL_PRODUCTS_QUERY, locale: 'en-us',
      cache: 'short', variables: expect.objectContaining({ first: 12, sortKey: 'BEST_SELLING', reverse: false }),
    } })
  })

  it('filters departments without a Shopify tag filter and refuses unknown subtypes', async () => {
    request.mockImplementation(async ({ data: { query } }) => {
      if (query === STORE_COLLECTIONS_QUERY) return { data: { collections: { nodes: [{ handle: 'shoes', title: 'Shoes' }] } } }
      const edges = ['shoes', 'tops'].map(tag => ({ node: { handle: tag, tags: [tag] } }))
      return { data: {
        localization: { country: { currency: { isoCode: 'USD' } } },
        collection: { id: 'Men', title: 'Men', products: { filters: [], edges, pageInfo } },
      } }
    })
    const ctx = context()
    const result = await loadCollection(ctx, 'men', 'shoes')
    expect(request).toHaveBeenCalledWith({ data: {
      query: COLLECTION_QUERY, locale: 'en-us',
      cache: 'short', variables: expect.objectContaining({ first: 250, filters: [{ tag: 'shoes' }] }),
    } })
    expect(result.listing.nodes.map((node: any) => node.handle)).toEqual(['shoes'])
    expect(result.listing.pageInfo.hasNextPage).toBe(false)
    await expect(loadCollection(ctx, 'men', 'unknown')).rejects.toMatchObject({ isNotFound: true })
  })

  it('selects landscape images for the hero and preserves panel order', async () => {
    const nodes = [1, 2, 8, 5, 4, 3, 0].map(id => ({
      id, products: { nodes: [] }, description: 'First. Second.', image: id ? { width: id, height: 1 } : null,
    }))
    request.mockResolvedValue({ data: { collections: { nodes }, products: { edges: [] } } })
    const home = await loadHome('en-us')
    expect(request).toHaveBeenCalledWith({ data: { query: HOME_QUERY, cache: 'short', locale: 'en-us' } })
    expect(home.hero.map(item => item.id)).toEqual([8, 5, 4, 3])
    expect(home.panels.map((item: any) => item.id)).toEqual([1, 2])
    expect(home.panels[0].tagline).toBe('First.')
  })
})
