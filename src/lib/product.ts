import { buildProductSelectionSearchParams, type SelectedOption } from '@shopify/hydrogen'
import type { CardProduct, Media, Money, PageProduct } from '@/types/product'
import type { LoaderContext } from './shop'

// 搜索页附带的参数不属于商品规格，不能送入 Shopify 的 selectedOptions。
export function productSearch(search: string) {
  const params = new URLSearchParams(search)
  for (const name of [...params.keys()]) {
    if (name === 'q' || name.startsWith('_')) params.delete(name)
  }
  return params
}

export function selectionSearch(selectedOptions: SelectedOption[], optionNames: string[], search = '') {
  return buildProductSelectionSearchParams({ selectedOptions, optionNames, base: productSearch(search) })
}

export function isDiscounted(price: Money, compareAtPrice?: Money | null): compareAtPrice is Money {
  return !!compareAtPrice && Number(compareAtPrice.amount) > Number(price.amount)
}

export function discountPercentage(price: Money, compareAtPrice?: Money | null) {
  if (!isDiscounted(price, compareAtPrice)) return 0
  const original = Number(compareAtPrice.amount)
  return Math.round((original - Number(price.amount)) / original * 100)
}

export function cardPrice(product: CardProduct) {
  const { minVariantPrice, maxVariantPrice } = product.priceRange
  const range = !!maxVariantPrice && Number(minVariantPrice.amount) !== Number(maxVariantPrice.amount)
  const variant = !range && product.selectedOrFirstAvailableVariant
  return {
    price: variant ? variant.price : minVariantPrice,
    compareAtPrice: variant ? variant.compareAtPrice : product.compareAtPriceRange?.minVariantPrice,
    from: range
  }
}

export function hoverImage(product: CardProduct) {
  const image = product.images.edges[1]?.node
  if (!image || product.options.some(option => option.optionValues.some(value => value.variant?.image?.id === image.id))) return
  return image
}

export const mediaImage = (media: Media) => media.__typename === 'MediaImage' ? media.image : media.previewImage

// 同一颜色的图以变体主图开头，截止到下一个颜色。第一张主图之前的媒体由所有变体共享。
export function variantMedia(items: Media[], variantUrl: string | undefined, urls: Set<string>) {
  if (!variantUrl) return items
  const start = items.findIndex(item => mediaImage(item)?.url === variantUrl)
  if (start < 0) return items
  const shared = items.findIndex(item => urls.has(mediaImage(item)?.url ?? ''))
  const end = items.findIndex((item, index) => index > start && urls.has(mediaImage(item)?.url ?? ''))
  return [...items.slice(start, end < 0 ? undefined : end), ...items.slice(0, shared)]
}

export const quantityLimit = (stock?: number | null) => stock && stock > 0 ? Math.min(stock, 10) : 10

type Crumb = { label: string, to?: string }

export function productTrail(product: PageProduct, { menu, t }: Pick<LoaderContext, 'menu' | 't'>, back?: string): Crumb[] {
  const home = { label: t('home.label'), to: '/' }
  const current = { label: product.title }
  const collections = product.collections.nodes
  const prefix = '/collections/'
  if (back?.startsWith(prefix)) {
    const [handle, type] = back.slice(prefix.length).split(/[?#]/)[0]!.split('/')
    const parent = collections.find(c => c.handle === handle)
    const child = collections.find(c => c.handle === type)
    if (parent) {
      const base = `/collections/${handle}`
      return [home, { label: parent.title, to: base }, ...child ? [{ label: child.title, to: `${base}/${type}` }] : [], current]
    }
  }
  const departments = menu.filter(item => item.kind === 'collection')
  const department = departments.find(item => collections.some(c => c.handle === item.handle))
  const types = collections.filter(c => !['frontpage', 'featured'].includes(c.handle) && !departments.some(item => item.handle === c.handle))
  const trail: Crumb[] = [home]
  if (department) trail.push({ label: department.label, to: department.to })
  if (types.length === 1) {
    const type = types[0]!
    trail.push({ label: type.title, to: department && product.tags.includes(type.handle) ? `${department.to}/${type.handle}` : `/collections/${type.handle}` })
  }
  if (trail.length === 1) trail.push({ label: t('breadcrumb.products'), to: '/collections/all' })
  return [...trail, current]
}
