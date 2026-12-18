import type { ComponentProps, ReactNode } from 'react'
import type { useProductForm } from '@/hooks/product'
import type { CardProduct, FormProduct, ImageData, Media, Money } from '@/types/product'

export interface CardProps {
  product: CardProduct
  loading?: 'eager' | 'lazy'
  fetchPriority?: 'high' | 'low' | 'auto'
  quickAdd?: boolean
  inline?: boolean
  sizes?: string
}

export interface ConfiguratorProps {
  product: FormProduct
  complementary?: CardProduct[]
  loading?: boolean
  compact?: boolean
  onSubmit?: () => void
  returnFocus?: HTMLElement | null
}

export type ProductOption = ReturnType<typeof useProductForm>['options'][number]

export interface OptionLinkProps {
  value: ProductOption['values'][number]
  kind: 'color' | 'image' | 'card' | 'tile'
  product: FormProduct
  compact: boolean
  select: () => void
  children: ReactNode
}

export interface PriceProps {
  price: Money
  compareAtPrice?: Money | null
  from?: boolean
  discount?: boolean
  className?: string
}

export interface ImageProps extends Omit<ComponentProps<'img'>, 'src' | 'srcSet' | 'width' | 'height'> {
  image?: ImageData | null
  width?: number
  height?: number
  portrait?: { image: ImageData, sizes: string }
  maxWidth?: number
  crop?: 'center' | 'top' | 'bottom' | 'left' | 'right'
}

export interface MediaProps {
  item: Media
  sizes: string
  title: string
  placeholder?: string
  high: boolean
}

export interface CarouselProps {
  items: Media[]
  sizes: string
  title: string
  start?: number
  placeholder?: string
  fullscreen?: boolean
  zoom?: boolean
  idle?: boolean
  onSelect?: (index: number) => void
  className?: string
}
