import { formatMoney } from '@shopify/hydrogen'
import { cn } from 'cn'
import { useShop } from '@/hooks/shop'
import { discountPercentage, isDiscounted } from '@/lib/product'
import type { PriceProps } from './types'

export function ProductPrice({ price, compareAtPrice, from, discount, className }: PriceProps) {
  const { t, locale } = useShop()
  if (!price?.currencyCode) return null
  const formatted = formatMoney(price, { locale }).toString()
  const label = from ? t('product.priceFrom', { price: formatted }) : formatted
  const reduced = isDiscounted(price, compareAtPrice)

  return (
    <span className={cn('inline-flex flex-wrap items-baseline gap-x-2', className)}>
      {reduced ? <span className="text-error">{label}</span> : label}
      {reduced && <s className="text-muted">{formatMoney(compareAtPrice, { locale }).toString()}</s>}
      {discount && reduced && (
        <span className={cn(
          'inline-flex rounded-sm bg-error/10 px-1.5 py-0.5',
          'text-xs font-medium text-error ring ring-error/25 ring-inset'
        )}>
          {t('product.discount', { percentage: discountPercentage(price, compareAtPrice) })}
        </span>
      )}
    </span>
  )
}
