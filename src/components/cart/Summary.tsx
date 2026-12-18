import { formatMoney } from '@shopify/hydrogen'
import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { ArrowRight, Tag } from 'lucide-react'
import { ProductPrice } from '@/components/product/Price'
import { useCart } from '@/hooks/cart'
import { useShop } from '@/hooks/shop'
import { cartButton } from './button'

export function CartSummary({ large = false }: { large?: boolean }) {
  const { t, locale } = useShop()
  const { cost, checkoutUrl, discountAllocations } = useCart(state => state.data)
  const pending = useCart(state => state.pending.cost === true || state.revalidating)
  const format = (amount: number) => formatMoney({ amount: String(amount), currencyCode: cost.totalAmount.currencyCode }, { locale }).toString()

  const totals = new Map<string, number>()
  for (const allocation of discountAllocations ?? []) {
    const label = ('code' in allocation && allocation.code) || ('title' in allocation && allocation.title) || ''
    totals.set(label, (totals.get(label) ?? 0) + Number(allocation.discountedAmount.amount))
  }
  const savings = [...totals.values()].reduce((sum, amount) => sum + amount, 0)
  const canCheckout = !!checkoutUrl && !pending

  return (
    <div className={cn(
      'w-full',
      large ? 'border-t border-default pt-6' : 'mt-5 grid grid-cols-2 gap-x-2'
    )}>
      <dl className={cn(
        'col-span-full flex flex-col transition-opacity',
        large ? 'gap-2.5 text-[15px]' : 'gap-2 text-sm',
        pending && 'opacity-50'
      )} aria-busy={pending}>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">{t('cart.subtotal')}</dt>
          <dd className="tabular-nums"><ProductPrice price={cost.subtotalAmount} /></dd>
        </div>
        {[...totals].map(([name, amount]) => (
          <div key={name} className="flex justify-between gap-4 text-success">
            <dt className="flex min-w-0 items-center gap-1.5">
              <Tag size={14} className="shrink-0" />
              <span className="truncate">{name ? t('cart.discount.amount', { code: name }) : t('cart.discount.title')}</span>
            </dt>
            <dd className="font-medium tabular-nums">{format(-amount)}</dd>
          </div>
        ))}
        <div className={cn(
          'flex items-baseline justify-between gap-4 font-medium',
          large ? 'text-xl' : 'text-[17px] leading-normal'
        )}>
          <dt>{t('cart.total')}</dt>
          <dd className="flex items-baseline gap-2 tabular-nums">
            {savings > 0 && (
              <s className={cn('font-normal text-muted', large ? 'text-[15px]' : 'text-sm')}>
                <span className="sr-only">{t('cart.discount.before')}</span>{format(Number(cost.totalAmount.amount) + savings)}
              </s>
            )}
            <ProductPrice price={cost.totalAmount} />
          </dd>
        </div>
      </dl>
      <p className={cn(
        'col-span-full text-muted',
        large ? 'mt-2.5 mb-5 text-[13px]' : 'mt-2 mb-4.5 text-xs'
      )}>{t('cart.taxes')}</p>
      {!large && <Link className={cartButton({ class: 'h-11 px-6 text-sm' })} to="/{-$locale}/cart">{t('cart.view')}</Link>}
      <a className={cartButton({ intent: 'primary', class: 'w-full px-6' })}
        href={canCheckout ? checkoutUrl : undefined} aria-disabled={!canCheckout || undefined}>
        {t('cart.checkout')}<ArrowRight size={16} />
      </a>
    </div>
  )
}
