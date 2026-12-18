import { formatMoney } from '@shopify/hydrogen'
import type { MoneyV2 } from '@shopify/hydrogen/customer-account-api-types'
import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { ShopImage } from '@/components/product/Image'
import { useShop } from '@/hooks/shop'
import type { OrderProps } from '@/types/account'
import { OrderStatuses } from './OrderStatuses'

const orderAddresses = ['shippingAddress', 'billingAddress'] as const
const orderTotals = [
  ['subtotal', 'subtotal'], ['shipping', 'totalShipping'], ['tax', 'totalTax'], ['total', 'totalPrice']
] as const

export function Order({ order }: OrderProps) {
  const { locale, t } = useShop()
  const detail = (key: string, values?: Record<string, string | number>) => t('account.orders.detail.' + key, values)
  const money = (amount: MoneyV2) => formatMoney(amount, { locale }).toString()
  const date = new Intl.DateTimeFormat(locale,{ dateStyle:'long',timeZone:'UTC' }).format(new Date(order.processedAt))
  return <section>
    <Link className="link-hover text-sm text-muted" to="/{-$locale}/account/orders">{t('account.orders.back')}</Link>
    <div className="mt-4 mb-10 flex flex-wrap items-start justify-between gap-4">
      <div><h2 className="text-[32px]/[1.15] font-medium">{detail('title',{name:order.name})}</h2>
        <p className="mt-2 text-[15px] text-muted">{detail('placed',{date})}</p><OrderStatuses order={order}/></div>
      {order.statusPageUrl && <a className="shop-button" target="_blank" rel="noopener" href={order.statusPageUrl}>{detail('manage')}</a>}
    </div>
    <div className="grid items-start gap-12 md:grid-cols-[minmax(0,1fr)_320px]">
      <div>
        <h3 className="mb-2 text-xl font-medium">{detail('items')}</h3>
        {order.lineItems.edges.map(({ node }) => <div key={node.id} className="flex items-center gap-4 border-b border-default py-4">
          <ShopImage image={node.image} alt={node.title} width={72} height={72} className="size-18 rounded-lg bg-elevated object-contain"/>
          <div className="min-w-0 grow text-sm text-muted">
            <p className="text-[15px] font-medium wrap-break-word text-highlighted">{node.title}</p>
            {node.variantTitle && node.variantTitle !== 'Default Title' && <p className="mt-0.5">{node.variantTitle}</p>}
            <p className="mt-0.5">{detail('quantity',{count:node.quantity})}</p>
          </div>
          {node.totalPrice && <span className="text-[15px] font-medium whitespace-nowrap">{money(node.totalPrice)}</span>}
        </div>)}
        {(order.shippingAddress || order.billingAddress) && <div className="mt-10 grid gap-6 md:grid-cols-2">
          {orderAddresses.map(k => order[k] && <div key={k}><h3 className="mb-2.5 font-medium">{detail(k)}</h3>
            <address className="text-sm/[1.7] whitespace-pre-line text-muted not-italic">{order[k].formatted.join('\n')}</address></div>)}
        </div>}
      </div>
      <div className="rounded-lg bg-elevated p-6"><h3 className="mb-4 text-xl font-medium">{detail('summary')}</h3>
        <dl className="text-sm">{orderTotals.map(([label, k]) => order[k] &&
          <div key={k} className={cn(
            'flex justify-between gap-4',
            label === 'total' ? 'mt-2.5 border-t border-inverted/8 pt-3.5 text-base font-medium' : 'py-1.5'
          )}>
            <dt>{detail(label)}</dt><dd>{money(order[k])}</dd></div>)}</dl>
      </div>
    </div>
  </section>
}
