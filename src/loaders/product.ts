import { getSelectedProductOptions } from '@shopify/hydrogen'
import { PRODUCT_QUERY, PRODUCT_RECOMMENDATIONS_QUERY } from '@/graphql/product'
import { missingResource } from '@/lib/not-found'
import { productSearch, productTrail } from '@/lib/product'
import type { LoaderContext } from '@/lib/shop'
import { storefront } from '@/lib/shopify/storefront'
import type { CardProduct, PageProduct } from '@/types/product'

export async function loadProduct(ctx: LoaderContext, handle: string) {
  const { locale, search, path, t, origin } = ctx
  const selectedOptions = getSelectedProductOptions({ searchParams: productSearch(search) })
  const [result, related] = await Promise.all([
    storefront.query(PRODUCT_QUERY, { locale, variables: { handle, selectedOptions }, cache: 'short' }),
    storefront.query(PRODUCT_RECOMMENDATIONS_QUERY, { locale, variables: { handle }, cache: 'long' }).catch(() => null)
  ])
  if (result.errors?.length) throw new Error(result.errors[0].message)
  const product: PageProduct | undefined = result.data?.product
  if (!product) throw await missingResource(locale, 'product')

  const variant = product.selectedOrFirstAvailableVariant
  const url = new URL(path(`/products/${product.handle}`), origin).href
  const images = product.media.edges.flatMap(({ node }) => node.previewImage?.url ? [node.previewImage.url] : [])
  const trail = productTrail(product, ctx)
  const meta: Record<string, string> = variant ? {
    'og:price:amount': variant.price.amount,
    'og:price:currency': variant.price.currencyCode,
    'og:availability': variant.availableForSale ? 'instock' : 'oos',
    'product:price:amount': variant.price.amount,
    'product:price:currency': variant.price.currencyCode,
    'product:availability': variant.availableForSale ? 'in stock' : 'out of stock'
  } : {}
  return {
    product,
    recommendations: (related?.data?.productRecommendations ?? []) as CardProduct[],
    complementary: (related?.data?.complementary ?? []) as CardProduct[],
    seo: {
      title: product.seo.title || product.title,
      description: product.seo.description || product.description || t('seo.description'),
      image: variant?.image?.url ?? images[0],
      type: 'product',
      meta,
      jsonLd: [{
        '@type': 'Product', '@id': `${url}#product`,
        name: product.title, description: product.description || undefined,
        url, image: images,
        brand: product.vendor ? { '@type': 'Brand', name: product.vendor } : undefined,
        category: product.productType || undefined,
        offers: variant ? {
          '@type': 'Offer', url: url + search,
          price: variant.price.amount, priceCurrency: variant.price.currencyCode,
          availability: `https://schema.org/${variant.availableForSale ? 'InStock' : 'OutOfStock'}`,
          itemCondition: 'https://schema.org/NewCondition'
        } : undefined
      }, {
        '@type': 'BreadcrumbList',
        itemListElement: trail.map(({ label, to }, i) => ({
          '@type': 'ListItem', position: i + 1, name: label, item: to ? new URL(path(to), origin).href : url
        }))
      }]
    }
  }
}
