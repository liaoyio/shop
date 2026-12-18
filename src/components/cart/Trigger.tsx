import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { ShoppingBag } from 'lucide-react'
import { useCart, useCartDrawer } from '@/hooks/cart'
import { useShop } from '@/hooks/shop'

export function CartTrigger() {
  const { t, pathname } = useShop()
  const { open, show } = useCartDrawer()
  const count = useCart(state => state.data.totalQuantity)
  return (
    <Link to="/{-$locale}/cart" aria-haspopup="dialog" aria-expanded={open}
      aria-label={count ? t('cart.openCount', count) : t('cart.open')}
      className={cn(
        'inline-flex h-10 items-center rounded-md px-2.5 text-sm font-medium',
        'text-highlighted tabular-nums transition-colors hover:bg-inverted/6'
      )}
      onClick={event => {
        if (pathname === '/cart' || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        show(event.currentTarget)
      }}>
      <ShoppingBag size={20} />
      <span className={cn(
        'relative inline-flex justify-end overflow-hidden transition-all',
        'motion-reduce:transition-none',
        count ? 'max-w-8 ps-1.5 duration-300 ease-out' : 'max-w-0 opacity-0 blur-xs duration-200 ease-in'
      )}>
        <span key={count} className={cn(
          'transition duration-300 ease-out motion-reduce:transition-none',
          'starting:scale-50 starting:opacity-0 starting:blur-xs'
        )}>{count || ''}</span>
      </span>
    </Link>
  )
}
