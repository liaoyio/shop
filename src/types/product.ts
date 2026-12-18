import type { ProductInput, ProductVariantInput } from '@shopify/hydrogen'

export type Money = ProductVariantInput['price']
export interface ImageData {
  id?: string | null
  url: string
  width?: number | null
  height?: number | null
  altText?: string | null
}
export type Media = {
  id: string
  alt?: string | null
  previewImage?: ImageData | null
} & (
  | { __typename: 'MediaImage', image?: ImageData | null }
  | { __typename: 'Video' | 'Model3d', sources: { url: string, mimeType: string }[] }
  | { __typename: 'ExternalVideo', embedUrl: string }
)

interface Variant extends ProductVariantInput {
  image?: ImageData | null
  quantityAvailable?: number | null
}

interface Option {
  name: string
  optionValues: {
    name: string
    variant?: { image?: Pick<ImageData, 'id'> | null } | null
    firstSelectableVariant?: Variant | null
    swatch?: { color?: string | null, image?: { previewImage?: ImageData | null } | null } | null
  }[]
}

export interface FormProduct extends ProductInput<Variant> {
  isGiftCard: boolean
  images: { edges: { node: ImageData }[] }
  options: Option[]
  priceRange: { minVariantPrice: Money, maxVariantPrice?: Money }
}

export interface CardProduct extends Omit<FormProduct, 'adjacentVariants'> {
  availableForSale: boolean
  compareAtPriceRange?: { minVariantPrice?: Money | null }
}

export interface ConfigurableProduct extends FormProduct {
  media: { edges: { node: Media }[] }
}

export interface PageProduct extends ConfigurableProduct {
  collections: { nodes: { handle: string, title: string }[] }
  seo: { title?: string | null, description?: string | null }
  description: string
  vendor: string
  tags: string[]
  productType: string
}
