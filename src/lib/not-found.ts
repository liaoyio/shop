import { notFound } from '@tanstack/react-router'
import { ERROR_BESTSELLERS_QUERY } from '@/graphql/product'
import type { CardProduct } from '@/types/product'
import { storefront } from '@/lib/shopify/storefront'

type MissingResource = 'product' | 'collection' | 'blog' | 'article' | 'policy'

export async function errorProducts(locale: string): Promise<CardProduct[]> {
  const result = await storefront.query(ERROR_BESTSELLERS_QUERY, { locale, cache: 'long' }).catch(() => null)
  return result?.data?.products?.edges?.map(({ node }: { node: CardProduct }) => node) ?? []
}

export async function missingResource(locale: string, resource?: MissingResource) {
  return notFound({ data: { resource, products: await errorProducts(locale) } })
}
