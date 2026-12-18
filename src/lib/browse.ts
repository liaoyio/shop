import {
  formatMoney, getFilterRemovalUrl, getSortByValue, isFilterInputActive, parseCollectionParams, serializeCollectionParams,
  type ProductFilter,
} from '@shopify/hydrogen'
import type { Listing } from '@/types/catalog'
import type { Translate } from '@/i18n'

interface Option {
  value: string
  label: string
}

export function cursorPage(params: URLSearchParams, size: number) {
  const before = params.get('before')
  return before ? { last: size, before } : { first: size, after: params.get('after') || undefined }
}

export function sortOptions(t: Translate, handle: string) {
  const option = (label: string, key: Parameters<typeof getSortByValue>[0], reverse = false) =>
    ({ label: t(`sort.${label}`), value: getSortByValue(key, reverse) })
  const price = [option('priceAscending', 'PRICE'), option('priceDescending', 'PRICE', true)]
  if (handle.startsWith('search:')) return [option('relevance', 'RELEVANCE'), ...price]
  const common = [
    option('bestSelling', 'BEST_SELLING'),
    option('titleAscending', 'TITLE'), option('titleDescending', 'TITLE', true),
    ...price,
  ]
  return handle === 'all' ? common : [
    option('featured', 'COLLECTION_DEFAULT'), ...common,
    option('createdAscending', 'CREATED'), option('createdDescending', 'CREATED', true),
  ]
}

export function filterParam(input: string) {
  try {
    const [entry] = serializeCollectionParams({ filters: [JSON.parse(input)], sortKey: undefined, reverse: false })
    if (entry) return { name: entry[0], value: entry[1] }
  } catch {
    return undefined
  }
}

export function resultCount({ totalCount, filters, clientFiltered, dataSearch, pageInfo, nodes }: Listing) {
  if (totalCount !== undefined) return totalCount
  const availability = !clientFiltered && filters.find(group => group.id === 'filter.v.availability')
  if (availability) {
    const parsed = parseCollectionParams(new URLSearchParams(dataSearch))
    const active = availability.values.filter((value: any) => isFilterInputActive(parsed.filters, value.input))
    if (active.length === 1) return active[0].count
  }
  if (!pageInfo.hasNextPage && !pageInfo.hasPreviousPage) return nodes.length
}

export function filterChips(applied: ProductFilter[], data: Listing, locale: string, t: Translate) {
  const currencyCode = data.currencyCode
  const money = (amount: number) => currencyCode
    ? formatMoney({ amount: String(amount), currencyCode }, { locale }).toString() : String(amount)
  function label(filter: ProductFilter) {
    if (filter.price) {
      const { min, max } = filter.price
      if (min != null && max != null) return t('filters.price.range', { min: money(min), max: money(max) })
      if (min != null) return t('filters.price.from', { min: money(min) })
      if (max != null) return t('filters.price.upTo', { max: money(max) })
    }
    return data.filters.flatMap(group => group.values).find(value => isFilterInputActive([filter], value.input))?.label ?? t('filters.active')
  }
  return applied.map(filter => {
    const next = getFilterRemovalUrl(new URLSearchParams(data.dataSearch), filter)
    return { key: JSON.stringify(filter), label: label(filter), search: next === '?' ? '' : next }
  })
}

interface FilterInput {
  filters?: Record<string, string[]>
  minPrice?: number
  maxPrice?: number
  sort?: string
}

export function filterSearch(data: Listing, options: Option[], { filters, minPrice, maxPrice, sort }: FilterInput) {
  const params = new URLSearchParams(data.dataSearch)
  params.delete('after')
  params.delete('before')
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
  if (filters) {
    for (const name of [...params.keys()]) {
      if (name.startsWith('filter.')) params.delete(name)
    }
    const choices = data.filters.filter(group => group.type !== 'PRICE_RANGE')
    for (const [name, values] of Object.entries(filters)) {
      const group = choices.find(item => same(item.label, name))
      if (!group) throw new Error(`Unknown filter "${name}". Available filters: ${choices.map(item => item.label).join(', ')}`)
      for (const value of values) {
        const input = group.values.find((item: any) => same(item.label, value))?.input
        const param = input && filterParam(input)
        if (!param) throw new Error(`Unknown value "${value}" for ${group.label}: ${group.values.map((item: any) => item.label).join(', ')}`)
        params.append(param.name, param.value)
      }
    }
  }
  if ((minPrice !== undefined || maxPrice !== undefined) && !data.filters.some(item => item.type === 'PRICE_RANGE')) {
    throw new Error('This page has no price filter. A collection or a search has one.')
  }
  if (minPrice !== undefined) params.set('filter.v.price.gte', String(minPrice))
  if (maxPrice !== undefined) params.set('filter.v.price.lte', String(maxPrice))
  if (sort !== undefined) {
    const option = options.find(item => same(item.value, sort) || same(item.label, sort))
    if (!option) throw new Error(`Unknown sort "${sort}": ${options.map(item => item.label).join(', ')}`)
    if (option.value === options[0].value) params.delete('sort_by')
    else params.set('sort_by', option.value)
  }
  return params.size ? `?${params}` : ''
}
