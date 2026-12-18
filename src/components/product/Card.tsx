import { Link, linkOptions } from '@tanstack/react-router'
import { cn } from 'cn'
import { useState } from 'react'
import { QuickAdd } from '@/components/cart/Add'
import { useShop } from '@/hooks/shop'
import { cardPrice, discountPercentage, hoverImage } from '@/lib/product'
import { rememberImage } from './Gallery'
import { PRODUCT_CARD_IMAGE_SIZES, ShopImage } from './Image'
import { ProductPrice } from './Price'
import type { CardProps } from './types'

declare module '@tanstack/react-router' {
  interface HistoryState { productReferrer?: string }
}

export function ProductCard({
  product, loading = 'lazy', fetchPriority, quickAdd = true, inline, sizes = PRODUCT_CARD_IMAGE_SIZES
}: CardProps) {
  const { pathname, search, t } = useShop()
  const link = linkOptions({
    to: '/{-$locale}/products/$handle',
    params: { handle: product.handle },
    state: { productReferrer: pathname + search }
  })
  const image = product.images.edges[0]?.node
  const hover = hoverImage(product)
  const [active, setActive] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const price = cardPrice(product)
  const discount = discountPercentage(price.price, price.compareAtPrice)
  const soldOut = !product.availableForSale

  return (
    <article className={cn('group', !inline && 'text-center')}
      onClick={event => { if (event.currentTarget.contains(event.target as Node)) rememberImage(product.handle, event.currentTarget, image?.url) }}
      onPointerEnter={event => { if (hover && event.pointerType !== 'touch') setActive(true) }}
      onFocus={event => { if (hover && event.target.matches(':focus-visible')) setActive(true) }}>
      <div className={cn(
        'relative aspect-square overflow-hidden rounded-lg bg-elevated',
        'has-[>a:focus-visible]:outline-3'
      )}>
        <Link {...link} aria-label={`${t('product.view')}: ${product.title}`} className="block size-full focus-visible:outline-none">
          {image && (
            <ShopImage image={image} alt={image.altText ?? product.title} sizes={sizes} maxWidth={1440} loading={loading} fetchPriority={fetchPriority}
              className={cn(
                'size-full object-cover transition-transform duration-600 ease-soft',
                'group-hover:scale-105'
              )} />
          )}
          {hover && active && (
            <ShopImage image={hover} alt="" sizes={sizes} maxWidth={1440} onLoad={() => setLoaded(true)}
              className={cn(
                'absolute inset-0 size-full object-cover opacity-0',
                'transition duration-600 ease-soft group-hover:scale-105',
                loaded && 'group-hover:opacity-100 group-has-focus-visible:opacity-100'
              )} />
          )}
        </Link>
        {(soldOut || !!discount || product.isGiftCard) && (
          <span className={cn(
            'absolute top-3 left-3 inline-flex h-6 items-center rounded-full px-2.5',
            'text-xs font-medium text-inverted',
            !soldOut && discount ? 'bg-error' : 'bg-inverted'
          )}>
            {soldOut ? t('product.soldOut') : discount ? t('product.discount', { percentage: discount }) : t('product.giftCard')}
          </span>
        )}
        {quickAdd && !soldOut && (
          <div className={cn(
            'absolute inset-x-3 bottom-3 transition duration-250',
            'lg:translate-y-2 lg:opacity-0',
            'lg:group-focus-within:translate-y-0 lg:group-focus-within:opacity-100',
            'lg:group-hover:translate-y-0 lg:group-hover:opacity-100'
          )}>
            <QuickAdd product={product} />
          </div>
        )}
      </div>
      <Link {...link} className={cn(
        'rounded-md',
        inline ? 'mt-3.5 flex justify-between gap-3' : 'mt-4 block'
      )}>
        <h3 className="text-[15px] font-medium text-highlighted">{product.title}</h3>
        <ProductPrice {...price} className={cn(
          'text-muted',
          inline ? 'shrink-0 text-[15px]' : 'mt-1 justify-center text-sm'
        )} />
      </Link>
    </article>
  )
}
