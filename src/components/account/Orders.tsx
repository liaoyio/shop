import { formatMoney } from '@shopify/hydrogen'
import type { Customer } from '@shopify/hydrogen/customer-account-api-types'
import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { ShopImage } from '@/components/product/Image'
import { useShop } from '@/hooks/shop'
import { OrderStatuses } from './OrderStatuses'

export function Orders({ orders }: { orders: Customer['orders']['edges'] }) {
  const { t, locale } = useShop()
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' })
  return <section>
    <h2 className="mb-6 text-2xl font-medium">{t('account.orders.title')}</h2>
    {!orders.length ? <div className="py-16 text-center">
      <p className="text-muted">{t('account.orders.empty')}</p>
      <Link className="shop-button mt-6" to="/{-$locale}/collections/all">{t('account.orders.browse')}</Link>
    </div> : <div className="flex flex-col gap-3">{orders.map(({ node: order }) => {
      const id = order.id.split('?')[0].split('/').pop()!
      return <article key={order.id} className={cn(
        'relative grid items-center gap-6 rounded-lg px-6 py-5 ring ring-default',
        'transition-shadow hover:ring-accented md:grid-cols-[auto_minmax(0,1fr)_auto]'
      )}>
        <div className="flex w-34 gap-2">{order.lineItems.edges.slice(0,2).map(({ node }) =>
          <ShopImage key={node.id} image={node.image} width={64} height={64} alt={node.title} className="size-16 rounded-md bg-elevated object-contain"/>)}</div>
        <div>
          <h3 className="text-[15px] font-medium">
            <Link to="/{-$locale}/account/orders/$id" params={{ id }} className="after:absolute after:inset-0">{order.name}</Link>
          </h3>
          <p className="mt-1 text-sm text-muted">{date.format(new Date(order.processedAt))}</p>
          <OrderStatuses order={order}/>
        </div>
        <div className="flex items-center justify-between gap-6 md:justify-end">
          <span className="text-[15px] font-medium">{formatMoney(order.totalPrice,{locale}).toString()}</span>
          <Link to="/{-$locale}/account/orders/$id" params={{ id }}
            aria-label={t('account.orders.viewLabel', { name: order.name })}
            className="shop-button relative h-10 px-4"
          >{t('account.orders.view')}</Link>
        </div>
      </article>
    })}</div>}
  </section>
}
