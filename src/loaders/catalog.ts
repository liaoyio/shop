import { normalizeCollectionSearch, parseCollectionParams } from '@shopify/hydrogen'
import {
  ALL_PRODUCTS_QUERY, COLLECTION_QUERY, DEPARTMENT_FILTERS_QUERY, DEPARTMENT_TAGS_QUERY, STORE_COLLECTIONS_QUERY,
} from '@/graphql/collection'
import { HOME_QUERY } from '@/graphql/home'
import { SEARCH_RESULTS_QUERY } from '@/graphql/search'
import { cursorPage } from '@/lib/browse'
import { shopName } from '@/lib/config'
import { missingResource } from '@/lib/not-found'
import { translator } from '@/i18n'
import type { LoaderContext } from '@/lib/shop'
import { storefront } from '@/lib/shopify/storefront'
import type { CollectionLink, Feature, Listing } from '@/types/catalog'
import type { CardProduct } from '@/types/product'

export async function loadHome(locale: string) {
  const t = translator(locale)
  const { data } = await storefront.query(HOME_QUERY, { locale, cache: 'short' })
  const collections: Feature[] = data.collections.nodes.filter((item: any) => item.image)
    .map(({ products, portraitImage, ...item }: any) => {
      const product = products.nodes[0]
      return {
        id: item.id, title: item.title, handle: item.handle, image: item.image,
        portraitImage: portraitImage?.reference?.image,
        tagline: (item.seo?.description || item.description || '').split(/(?<=[.!?])\s/)[0],
        product: product && {
          handle: product.handle, title: product.title,
          customizable: product.options.some((option: any) => option.optionValues.length > 1),
        },
      }
    })
  const ratio = ({ image }: Feature) => (image.width ?? 1) / (image.height ?? 1)
  const hero = [...collections].sort((a, b) => ratio(b) - ratio(a)).slice(0, 4)
  const bestsellers: CardProduct[] = data.products.edges.map(({ node }: any) => node)
  return {
    hero, panels: collections.filter(item => !hero.includes(item)).slice(0, 4),
    bestsellers,
    seo: { title: shopName, description: t('seo.description') },
  }
}

export async function loadDepartmentTags(handle: string, locale: string): Promise<string[]> {
  const options = { locale, variables: { handle }, cache: 'long' as const }
  const { data } = await storefront.query(DEPARTMENT_FILTERS_QUERY, options)
  const tags = data?.collection?.products.filters.find((filter: any) => filter.id === 'filter.p.tag')
  if (tags) return tags.values.flatMap((item: any) => JSON.parse(item.input).tag ?? [])

  const { data: fallback } = await storefront.query(DEPARTMENT_TAGS_QUERY, options)
  return [...new Set<string>(fallback?.collection?.products.nodes.flatMap((product: any) => product.tags))]
}

async function getTabs({ menu, locale, t }: LoaderContext, handle: string, type?: string) {
  const departments = menu.filter(item => item.kind === 'collection')
  const department = departments.find(item => item.handle === handle)
  const [{ data }, tags] = await Promise.all([
    storefront.query(STORE_COLLECTIONS_QUERY, { locale, cache: 'long' }),
    department && !department.children.length ? loadDepartmentTags(handle, locale) : [] as string[],
  ])
  const hidden = new Set(['featured', 'frontpage', ...departments.map(item => item.handle)])
  const types: CollectionLink[] = data.collections.nodes.filter((item: CollectionLink) => !hidden.has(item.handle))
  const typeCollection = types.find(item => item.handle === type)
  if (type && (!typeCollection || type === handle)) throw await missingResource(locale, 'collection')
  const tabs = department ? [
    { label: t('collection.tabs.all'), to: department.to, active: !type },
    ...(department.children.length
      ? department.children.map(child => ({ label: child.label, to: child.to, active: false }))
      : types.filter(item => tags.includes(item.handle)).map(item => ({
          label: item.title, to: `/collections/${handle}/${item.handle}`, active: item.handle === type,
        }))),
  ] : [
    { label: t('collection.allProducts.title'), to: '/collections/all', active: handle === 'all' },
    ...types.map(item => ({ label: item.title, to: `/collections/${item.handle}`, active: item.handle === handle })),
  ]
  return { tabs, typeCollection }
}

async function getCollection({ locale, pathname, search, t }: LoaderContext, handle: string, type?: string) {
  const dataSearch = normalizeCollectionSearch(search)
  const params = new URLSearchParams(dataSearch)
  const { filters, sortKey, reverse } = parseCollectionParams(params)
  const page = cursorPage(params, 12)
  if (handle === 'all' && !type) {
    const sortable = sortKey === 'PRICE' || sortKey === 'TITLE'
    const { data } = await storefront.query(ALL_PRODUCTS_QUERY, {
      locale,
      variables: { ...page, sortKey: sortable ? sortKey : 'BEST_SELLING', reverse: sortable && reverse },
      cache: 'short',
    })
    return {
      collection: { title: t('collection.allProducts.title'), description: t('collection.allProducts.description') } as any,
      listing: {
        handle, pathname, dataSearch, filters: [], pageInfo: data.products.pageInfo,
        nodes: data.products.edges.map(({ node }: any) => node),
      } satisfies Listing,
    }
  }

  const fetchPage = (cursor: typeof page) => storefront.query(COLLECTION_QUERY, {
    locale,
    variables: { handle, ...cursor, sortKey, reverse, filters: [...filters, ...(type ? [{ tag: type }] : [])] },
    cache: 'short',
  })
  let { data } = await fetchPage(page)
  if (!data?.collection) throw await missingResource(locale, 'collection')
  // 未启用标签筛选的商店会忽略 tag，沿用模板按最多 250 件商品筛选的逻辑。
  const clientFiltered = Boolean(type && !data.collection.products.filters.some((filter: any) => filter.id === 'filter.p.tag'))
  if (clientFiltered) data = (await fetchPage({ first: 250, after: undefined })).data
  if (!data?.collection) throw await missingResource(locale, 'collection')
  const { products, ...collection } = data.collection
  const nodes = products.edges.map(({ node }: any) => node)
  return {
    collection,
    listing: {
      handle, pathname, dataSearch, clientFiltered, currencyCode: data.localization.country.currency.isoCode, filters: products.filters,
      nodes: clientFiltered ? nodes.filter((node: any) => node.tags.includes(type)) : nodes,
      pageInfo: clientFiltered ? { hasNextPage: false, hasPreviousPage: false } : products.pageInfo,
    } satisfies Listing,
  }
}

export async function loadCollection(ctx: LoaderContext, handle: string, type?: string) {
  const { path, t } = ctx
  const [{ tabs, typeCollection }, { collection, listing }] = await Promise.all([
    getTabs(ctx, handle, type), getCollection(ctx, handle, type),
  ])
  const absolute = (url: string) => new URL(path(url), ctx.origin).href
  const base = `/collections/${handle}`
  const url = absolute(type ? `${base}/${type}` : base)
  const jsonLd: any[] = [{
    '@type': 'CollectionPage', '@id': url, url, name: typeCollection?.title ?? collection.title,
    description: collection.id ? collection.description || undefined : undefined,
    mainEntity: {
      '@type': 'ItemList', numberOfItems: listing.nodes.length,
      itemListElement: listing.nodes.map((node: any, index: number) => ({
        '@type': 'ListItem', position: index + 1, name: node.title, url: absolute(`/products/${node.handle}`),
      })),
    },
  }]
  if (collection.id) {
    jsonLd.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { name: t('home.label'), item: absolute('/') },
        { name: collection.title, item: absolute(base) },
        ...(typeCollection ? [{ name: typeCollection.title, item: url }] : []),
      ].map((item, index) => ({ '@type': 'ListItem', position: index + 1, ...item })),
    })
  }
  return {
    collection, tabs, listing,
    seo: {
      title: [typeCollection?.title, collection.seo?.title || collection.title].filter(Boolean).join(' | '),
      description: collection.seo?.description || collection.description || t('seo.description'),
      image: collection.image?.url, jsonLd,
    },
  }
}

export type CollectionData = Awaited<ReturnType<typeof loadCollection>>

export async function loadSearch(locale: string, search: string) {
  const t = translator(locale)
  const dataSearch = normalizeCollectionSearch(search)
  const params = new URLSearchParams(dataSearch)
  const term = params.get('q')?.trim() ?? ''
  const seo = { title: term ? t('search.results', { term }) : t('search.label'), description: t('search.description') }
  if (!term) return { term, seo }
  const { filters, sortKey, reverse } = parseCollectionParams(params)
  const { data } = await storefront.query(SEARCH_RESULTS_QUERY, {
    locale,
    variables: {
      ...cursorPage(params, 12), term, filters,
      sortKey: sortKey === 'PRICE' ? 'PRICE' : 'RELEVANCE', reverse: sortKey === 'PRICE' && reverse,
    },
    cache: 'short',
  })
  const { productFilters, pageInfo, nodes, totalCount } = data.search
  const listing: Listing = {
    handle: `search:${term}`, pathname: '/search', dataSearch, term, currencyCode: data.localization.country.currency.isoCode,
    filters: productFilters, pageInfo, nodes: nodes.filter((node: any) => node.__typename === 'Product'), totalCount,
  }
  return { term, seo, listing }
}
