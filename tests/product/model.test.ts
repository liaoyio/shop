import { describe, expect, it, vi } from 'vitest'
import { getSrcSet } from '@unpic/core/base'
import { responsiveImage } from '@/components/product/Image'
import { loadProduct } from '@/loaders/product'
import { productTrail, cardPrice, discountPercentage, hoverImage, quantityLimit, selectionSearch, variantMedia } from '@/lib/product'
import type { CardProduct, Media, PageProduct } from '@/types/product'
import type { LoaderContext } from '@/lib/shop'
import { queryStorefront } from '@/lib/shopify/functions'

vi.mock('@/lib/shopify/functions', () => ({ queryStorefront: vi.fn() }))

const money = (amount: string) => ({ amount, currencyCode: 'CAD' })
const image = (id: string) => ({ id, url: 'https://cdn.shopify.com/' + id + '.jpg?v=4' })
const variant = {
  id: 'gid://shopify/ProductVariant/78', title: 'Blue', price: money('80'), compareAtPrice: money('100'),
  selectedOptions: [{ name: 'Color', value: 'Blue' }], availableForSale: false, image: image('blue')
}
const card: CardProduct = {
  id: 'gid://shopify/Product/11', title: 'Boots', availableForSale: true, isGiftCard: false, handle: 'boots',
  images: { edges: [{ node: image('blue') }, { node: image('red') }] },
  options: [{ name: 'Color', optionValues: [{ name: 'Blue', variant: { image: image('blue') } }, { name: 'Red', variant: { image: image('red') } }] }],
  priceRange: { minVariantPrice: money('65'), maxVariantPrice: money('80') },
  compareAtPriceRange: { minVariantPrice: money('70') },
  selectedOrFirstAvailableVariant: variant
}
const media: Media[] = ['shared', 'blue', 'side', 'red'].map(id => ({ id, __typename: 'MediaImage', image: image(id) }))
const product: PageProduct = {
  ...card, description: 'Winter boots', vendor: 'Main', tags: ['shoes'], productType: 'Boots',
  seo: {}, adjacentVariants: [], media: { edges: media.map(node => ({ node })) },
  collections: { nodes: ['men', 'women', 'shoes', 'frontpage'].map(handle => ({ handle, title: handle })) }
}

function context(): LoaderContext {
  return {
    language: 'FR', country: 'CA', locale: 'fr-ca',
    origin: 'https://store.example',
    menu: ['men', 'women'].map(handle => ({ handle, kind: 'collection', to: '/collections/' + handle, label: handle, children: [] })),
    path: url => '/fr-ca' + url, t: key => key, pathname: '/products/boots',
    search: '?q=boot&_sid=x&Color=Blue&variant=78'
  }
}

describe('Product variants and media', () => {
  it('keeps unrelated filters and removes search attribution, obsolete options and a legacy variant id', () => {
    const params = selectionSearch(variant.selectedOptions, ['Color', 'Size'], '?q=boot&_sid=x&Color=Red&Size=L&variant=52&ref=a&ref=b')
    expect(params.toString()).toBe('ref=a&ref=b&Color=Blue')
  })

  it('limits tracked stock and leaves untracked or oversellable inventory at ten', () => {
    expect([2, 11, 0, -1, null, undefined].map(quantityLimit)).toEqual([2, 10, 10, 10, 10, 10])
  })

  it('uses the minimum range price on cards, and a variant discount only for a single price', () => {
    expect(cardPrice(card)).toEqual({ price: money('65'), compareAtPrice: money('70'), from: true })
    const single = cardPrice({ ...card, priceRange: { minVariantPrice: money('80'), maxVariantPrice: money('80.00') } })
    expect(single).toEqual({ price: money('80'), compareAtPrice: money('100'), from: false })
    expect(discountPercentage(single.price, single.compareAtPrice)).toBe(20)
    expect(discountPercentage(money('100'), money('75'))).toBe(0)
  })

  it('does not display another color as a hover photo, and appends shared media', () => {
    expect(hoverImage(card)).toBeUndefined()
    const urls = new Set([image('blue').url, image('red').url])
    expect(variantMedia(media, image('blue').url, urls).map(item => item.id)).toEqual(['blue', 'side', 'shared'])
    expect(variantMedia(media, image('red').url, urls).map(item => item.id)).toEqual(['red', 'shared'])
    expect(variantMedia(media, undefined, new Set())).toEqual(media)
  })

  it('keeps Shopify versioning and never advertises a wider image than the original', () => {
    const source = responsiveImage({ ...image('red'), width: 475 }, '160px')!
    const urls = getSrcSet(source).split(',').map(entry => new URL(entry.trim().split(' ')[0]))
    expect(urls.every(url => url.searchParams.get('v') === '4')).toBe(true)
    expect(Math.max(...urls.map(url => Number(url.searchParams.get('width'))))).toBe(475)
    expect(responsiveImage({ url: 'https://example.com/red.jpg' }, '160px')).toBeUndefined()
  })
})

describe('Product page data', () => {
  it('follows the referring department only when the product belongs to it', () => {
    const ctx = context()
    expect(productTrail(product, ctx, '/collections/women/shoes?sort=price')).toContainEqual({ label: 'shoes', to: '/collections/women/shoes' })
    expect(productTrail(product, ctx, '/collections/outlet')).toContainEqual({ label: 'shoes', to: '/collections/men/shoes' })
  })

  it('keeps the selected price, availability and language when recommendations fail', async () => {
    const ctx = context()
    const request = vi.mocked(queryStorefront).mockReset()
    request.mockResolvedValueOnce({ data: { product } }).mockRejectedValueOnce(new Error('unavailable'))
    const page = await loadProduct(ctx, 'boots')
    expect(request.mock.calls[0][0].data.variables).toEqual({ handle: 'boots', selectedOptions: variant.selectedOptions })
    expect(request.mock.calls.map(([input]) => input.data.locale)).toEqual(['fr-ca', 'fr-ca'])
    expect(page.recommendations).toEqual([])
    expect(page.seo.jsonLd[1].itemListElement?.[1].item).toBe('https://store.example/fr-ca/collections/men')
    expect(page.seo.meta['product:availability']).toBe('out of stock')
    expect(page.seo.jsonLd[0].offers).toMatchObject({
      price: '80', priceCurrency: 'CAD', availability: 'https://schema.org/OutOfStock',
      url: 'https://store.example/fr-ca/products/boots' + ctx.search
    })
  })

  it('distinguishes a missing product from a failed Storefront request', async () => {
    const ctx = context()
    const request = vi.mocked(queryStorefront).mockReset()
    request.mockResolvedValue({ data: { product: null } })
    await expect(loadProduct(ctx, 'boots')).rejects.toMatchObject({ isNotFound: true })
    request.mockResolvedValueOnce({ data: null, errors: [{ message: 'down' }] })
    await expect(loadProduct(ctx, 'boots')).rejects.toThrow('down')
  })
})
