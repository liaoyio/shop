import { useLayoutEffect, useRef } from 'react'
import { formatMoney, isFilterInputActive, parseCollectionParams } from '@shopify/hydrogen'
import { filterSearch, resultCount, sortOptions } from '@/lib/browse'
import { cardPrice, discountPercentage, isDiscounted } from '@/lib/product'
import type { Listing } from '@/types/catalog'
import { useShop } from './shop'
import { useTool } from './tools'

const schema = {
  type: 'object',
  properties: {
    filters: {
      type: 'object',
      additionalProperties: { type: 'array', items: { type: 'string' } },
      description: 'The filters to apply, replacing the current ones and the price, like {"Color": ["Green"]}. {} clears them.',
    },
    minPrice: { type: 'number', minimum: 0, description: 'The lowest price, in the currency on screen.' },
    maxPrice: { type: 'number', minimum: 0, description: 'The highest price, in the currency on screen.' },
    sort: { type: 'string', description: 'A sort option, like "Price, low to high".' },
  },
}

export function useFilterTool(data: Listing, navigate: (search: string) => Promise<void>) {
  const { path, t, locale } = useShop()
  const options = sortOptions(t, data.handle)
  function describe() {
    const params = new URLSearchParams(data.dataSearch)
    const { filters } = parseCollectionParams(params)
    const sort = params.get('sort_by') ?? options[0].value
    const choices = data.filters.filter(group => group.type !== 'PRICE_RANGE')
    return {
      count: resultCount(data),
      filters: Object.fromEntries(choices.map(group => [group.label, group.values
        .filter((item: any) => item.count > 0 || isFilterInputActive(filters, item.input))
        .map((item: any) => isFilterInputActive(filters, item.input) ? `${item.label} (applied)` : item.label)])),
      price: filters.find(filter => filter.price)?.price,
      sort: options.find(item => item.value === sort)?.label,
      sortOptions: options.map(item => item.label),
      onScreen: data.nodes.length,
      products: data.nodes.slice(0, 24).map(product => {
        const { price, from } = cardPrice(product)
        const compare = product.compareAtPriceRange?.minVariantPrice
        return {
          title: product.title, path: path(`/products/${product.handle}`),
          price: `${from ? 'from ' : ''}${formatMoney(price, { locale })}`,
          ...!from && isDiscounted(price, compare) && {
            compareAtPrice: formatMoney(compare, { locale }).toString(),
            discount: `${discountPercentage(price, compare)}%`,
          },
          available: product.availableForSale,
        }
      }),
    }
  }
  const current = useRef({ search: data.dataSearch, describe })
  useLayoutEffect(() => { current.current = { search: data.dataSearch, describe } })
  useTool('filter_products', 'Filter and sort products by color, size, availability or price. Read the results, discounts, and available filters.', schema,
    async (args, signal) => {
      if (Object.values(args).every(value => value === undefined)) return describe()
      const next = filterSearch(data, options, args)
      await navigate(next)
      const deadline = Date.now() + 10000
      while (new URLSearchParams(current.current.search).toString() !== new URLSearchParams(next).toString()) {
        signal.throwIfAborted()
        if (Date.now() > deadline) throw new Error('The filtered results did not finish loading.')
        await new Promise(resolve => setTimeout(resolve, 30))
      }
      return current.current.describe()
    })
}
