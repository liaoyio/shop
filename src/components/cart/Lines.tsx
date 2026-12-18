import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { ArrowRight, CircleAlert, X } from 'lucide-react'
import { useState } from 'react'
import { useCart } from '@/hooks/cart'
import { useShop } from '@/hooks/shop'
import { cartButton } from './button'
import { LineItem } from './LineItem'

export function CartLines({ large = false }: { large?: boolean }) {
  const { t } = useShop()
  const { data: { lines: { nodes: lines } }, loading, errors } = useCart(state => state)
  const [dismissedAt, dismiss] = useState(0)
  const orphaned = [...errors.lines].flatMap(([id, group]) => lines.some(line => line.id === id) ? [] : group.userErrors)
  const messages = [...errors.network, ...errors.cart.userErrors, ...orphaned].map(error => error.message)

  return (
    <div className={cn('flex flex-col', !large && 'min-h-0 flex-1 overflow-y-auto')}>
      {messages.length > 0 && errors.lastUpdatedAt > dismissedAt && (
        <div role="alert" className={cn(
          'flex items-start gap-2.5 rounded-lg bg-error/10 p-4 text-sm text-error',
          'ring ring-error/25 ring-inset',
          large ? 'mb-6' : 'mx-6 mt-5'
        )}>
          <CircleAlert size={20} className="shrink-0" />
          <div className="grow"><p className="font-medium">{t('cart.error')}</p><p>{messages.join(' ')}</p></div>
          <button type="button" aria-label={t('close')} onClick={() => dismiss(errors.lastUpdatedAt)}><X size={16} /></button>
        </div>
      )}
      {loading || lines.length ? (
        <ul aria-label={t('cart.title')} aria-busy={loading || undefined} className={large ? 'border-t border-default' : 'px-6'}>
          {loading && [1, 2].map(i => (
            <li key={i} className={cn(
              'grid grid-cols-[96px_minmax(0,1fr)] border-b border-default',
              large ? 'gap-6 py-6 md:grid-cols-[128px_minmax(0,1fr)]' : 'gap-4 py-5'
            )}>
              <div className="aspect-square animate-pulse rounded-lg bg-elevated" />
              <div className="flex flex-col gap-2 pt-1">
                <div className="h-4 w-1/2 animate-pulse rounded-md bg-elevated" />
                <div className="h-3.5 w-1/4 animate-pulse rounded-md bg-elevated" />
              </div>
            </li>
          ))}
          {lines.map(line => <LineItem key={line.id} line={line} large={large} />)}
        </ul>
      ) : (
        <div className={cn(
          'flex flex-col items-center gap-5 text-center',
          large ? 'border-t border-default py-18' : 'my-auto py-16'
        )}>
          <p className="text-[15px] text-toned">{t('cart.empty')}</p>
          <Link to="/{-$locale}/collections/all" className={cartButton({ class: 'h-11 px-5 text-sm' })}>
            {t('cart.continue')}<ArrowRight size={16} />
          </Link>
        </div>
      )}
    </div>
  )
}
