import { cn } from 'cn'
import { useCart } from '@/hooks/cart'
import { useShop } from '@/hooks/shop'
import { CartView } from './Analytics'
import { CartDiscounts } from './Discounts'
import { CartLines } from './Lines'
import { CartNote } from './Note'
import { CartSummary } from './Summary'

export function CartPage() {
  const { t } = useShop()
  const hasLines = useCart(state => state.data.lines.nodes.length > 0)
  return (
    <div className="shop-container pb-24">
      <header className="pt-12 pb-10 text-center">
        <h1 className="text-[40px]/[1.1] font-medium text-balance text-highlighted">{t('cart.title')}</h1>
        <p className="mx-auto mt-2.5 max-w-130 text-[15px]/[1.6] text-pretty text-muted">{t('cart.description')}</p>
      </header>
      <div className={cn(
        'mx-auto grid max-w-290 items-start gap-10',
        hasLines && 'lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-16'
      )}>
        <CartLines large />
        <CartView />
        {hasLines && (
          <aside className={cn(
            'flex flex-col gap-7 overflow-hidden rounded-lg bg-default p-7 ring ring-default',
            'lg:sticky lg:top-[calc(var(--ui-header-height)+--spacing(6))]'
          )}>
            <CartDiscounts large />
            <CartNote />
            <CartSummary large />
          </aside>
        )}
      </div>
    </div>
  )
}
