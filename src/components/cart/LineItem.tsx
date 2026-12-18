import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { useId, type ComponentProps } from 'react'
import { ShopImage } from '@/components/product/Image'
import { ProductPrice } from '@/components/product/Price'
import { useCart, useCartForm, type CartLine } from '@/hooks/cart'
import { useShop } from '@/hooks/shop'

function QuantityButton(props: ComponentProps<'button'>) {
  return <button type="submit" {...props} className={cn(
    'inline-flex size-9 items-center justify-center rounded-full transition-colors',
    'hover:bg-default active:bg-default disabled:cursor-not-allowed'
  )} />
}

export function LineItem({ line, large }: { line: CartLine, large: boolean }) {
  const { t } = useShop()
  const { formProps, register } = useCartForm()
  const pending = useCart(state => state.pending.lines.has(line.id))
  const errors = useCart(state => state.errors.lines.get(line.id)?.userErrors)
  const errorId = useId()
  const optimistic = line.id.startsWith('optimistic:')
  const { merchandise, cost } = line
  const handle = merchandise?.product.handle ?? ''

  return (
    <li className="border-b border-default">
      <form {...formProps()} className={cn(
        'relative grid grid-cols-[96px_minmax(0,1fr)]',
        large ? 'gap-6 py-6 md:grid-cols-[128px_minmax(0,1fr)]' : 'gap-4 py-5'
      )}>
        <button {...register('set')} tabIndex={-1} />
        <input type="hidden" {...register('lineId', { value: line.id })} />
        <Link to="/{-$locale}/products/$handle" params={{ handle }} disabled={!handle}
          aria-label={`${t('product.view')}: ${merchandise?.product.title ?? ''}`}
          className="group block aspect-square overflow-hidden rounded-lg bg-elevated"
        >
          {merchandise?.image && (
            <ShopImage image={merchandise.image} alt={merchandise.image.altText ?? merchandise.product.title} width={large ? 128 : 96} height={large ? 128 : 96}
              sizes={large ? '(min-width: 768px) 128px, 96px' : undefined}
              className={cn(
                'size-full object-cover transition-transform duration-600 ease-soft',
                'group-hover:scale-105'
              )} />
          )}
        </Link>
        <div className={cn('flex min-h-24 flex-col justify-between gap-3', large && 'md:min-h-32')}>
          <div className={cn('flex justify-between', large ? 'gap-4 text-[17px]' : 'gap-3 text-[15px]')}>
            <div className="min-w-0">
              <Link to="/{-$locale}/products/$handle" params={{ handle }} disabled={!handle} className="block font-medium text-highlighted">
                {merchandise?.product.title}
              </Link>
              {merchandise?.title && merchandise.title !== 'Default Title' && (
                <p className={cn('text-muted', large ? 'mt-1 text-sm' : 'mt-0.75 text-[13px]')}>{merchandise.title}</p>
              )}
              {large && cost.amountPerQuantity && (
                <ProductPrice price={cost.amountPerQuantity} compareAtPrice={cost.compareAtAmountPerQuantity} className="mt-0.5 text-sm text-muted tabular-nums" />
              )}
            </div>
            <ProductPrice price={cost.totalAmount} compareAtPrice={cost.subtotalAmount}
              className={cn(
                'h-fit font-medium tabular-nums whitespace-nowrap transition-opacity',
                pending && 'opacity-50'
              )} />
          </div>
          <div className={cn('flex items-center justify-between', large ? 'gap-4' : 'gap-3')}>
            <div role="group" aria-label={t('product.quantity')} className={cn(
              'inline-flex h-10 items-center rounded-full bg-elevated p-0.5',
              'transition-opacity has-[input:focus-visible]:outline-3',
              pending && 'opacity-50'
            )}>
              <QuantityButton {...register('decrease')} aria-label={t('cart.decrease')} disabled={optimistic}>
                <Minus size={14} />
              </QuantityButton>
              <input key={line.quantity} data-base-ui-swipe-ignore {...register('quantity', { value: line.quantity, interactive: true })} readOnly
                className={cn(
                  'pointer-events-none bg-transparent text-center font-medium tabular-nums',
                  'focus:outline-none',
                  large ? 'w-8 text-[15px]' : 'w-7 text-sm'
                )}
                aria-label={t('product.quantity')} aria-invalid={errors?.length ? true : undefined} aria-describedby={errors?.length ? errorId : undefined} disabled={optimistic} />
              <QuantityButton {...register('increase')} aria-label={t('cart.increase')} disabled={optimistic}>
                <Plus size={14} />
              </QuantityButton>
            </div>
            <button type="submit" {...register('remove')} disabled={optimistic} aria-label={t('cart.remove')}
              className={cn(
                'inline-flex size-10 items-center justify-center rounded-full bg-elevated',
                'text-muted transition-colors hover:bg-inverted/8 hover:text-highlighted',
                'disabled:cursor-not-allowed'
              )}>
              <Trash2 size={20} />
            </button>
          </div>
          {!!errors?.length && <div role="alert" id={errorId} className="text-sm text-error">{errors.map(error => <p key={error.message}>{error.message}</p>)}</div>}
        </div>
      </form>
    </li>
  )
}
