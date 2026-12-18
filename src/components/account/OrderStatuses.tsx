import { cn } from 'cn'
import { useShop } from '@/hooks/shop'
import type { OrderProps } from '@/types/account'

export function OrderStatuses({ order }: OrderProps) {
  const { t } = useShop()
  return <div className="mt-2.5 flex flex-wrap gap-1.5">
    {[['status',order.financialStatus],['fulfillment',order.fulfillmentStatus]].map(([group,key]) => {
      if (!key) return null
      return <span key={group} className={cn(
        'rounded-full px-2.5 py-1 text-xs font-medium',
        ['FULFILLED', 'READY_FOR_DELIVERY', 'READY_FOR_PICKUP', 'PAID'].includes(key) ? 'bg-success/10 text-success'
          : ['VOIDED', 'EXPIRED'].includes(key) ? 'bg-error/10 text-error'
          : ['PARTIALLY_REFUNDED', 'REFUNDED', 'OPEN', 'UNFULFILLED', 'RESTOCKED'].includes(key)
            ? 'bg-elevated text-toned' : 'bg-warning/10 text-warning'
      )}>{t('account.orders.' + group + '.' + key)}</span>
    })}
  </div>
}
