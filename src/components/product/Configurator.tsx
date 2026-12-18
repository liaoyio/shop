import { canAddToCart, formatMoney } from '@shopify/hydrogen'
import { useLatest } from 'ahooks'
import { cn } from 'cn'
import { LoaderCircle, Minus, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { cartButton } from '@/components/cart/button'
import { ProductOptions } from '@/components/product/option/Group'
import { useCartDrawer } from '@/hooks/cart'
import { useProductForm } from '@/hooks/product'
import { useAssistantOpen, useShop } from '@/hooks/shop'
import { useTool } from '@/hooks/tools'
import { isDiscounted, quantityLimit } from '@/lib/product'
import { until } from '@/lib/until'
import type { Money } from '@/types/product'
import { ProductPrice } from './Price'
import { BuyWithShop } from './BuyWithShop'
import type { ConfiguratorProps } from './types'
import { Complementary } from './Complementary'

const multiply = (money: Money, quantity: number) => ({ ...money, amount: (Number(money.amount) * quantity).toFixed(2) })

function QuantityButton({ increase = false, disabled, onClick }: {
  increase?: boolean, disabled: boolean, onClick: () => void
}) {
  const { t } = useShop()
  const Icon = increase ? Plus : Minus
  return (
    <button type="button" aria-label={t(increase ? 'cart.increase' : 'cart.decrease')}
      disabled={disabled} onClick={onClick} className={cn(
        'absolute inline-flex size-9 shrink-0 items-center justify-center rounded-full',
        'bg-elevated hover:bg-inverted/8 active:bg-inverted/8',
        'disabled:cursor-not-allowed disabled:opacity-75',
        increase ? 'end-0' : 'start-0'
      )}>
      <Icon size={20} />
    </button>
  )
}

export function Configurator({
  product, complementary, loading = false, compact = false, onSubmit, returnFocus
}: ConfiguratorProps) {
  const { t, locale } = useShop()
  const assistantOpen = useAssistantOpen()
  const { show, choosing, readCart } = useCartDrawer()
  const form = useProductForm()
  const { selectedVariant: variant, options, pending, register } = form
  const cartForm = useRef<HTMLFormElement>(null)
  const submitButton = useRef<HTMLButtonElement>(null)
  const quiet = useRef(false)
  const [quantity, setQuantity] = useState(1)
  const max = quantityLimit(variant?.quantityAvailable)
  const choosable = options.filter(option => option.values.length > 1)
  const selection = choosable.flatMap(option => option.values.filter(value => value.selected).map(value => value.name))
  const summary = [product.title, ...selection].join(', ')
  const price = variant?.price ?? product.priceRange.minVariantPrice
  const compareAtPrice = variant?.compareAtPrice
  const addable = canAddToCart(product, options)
  const low = variant && variant.quantityAvailable != null && variant.quantityAvailable > 0 && variant.quantityAvailable <= 5
  const availability = !variant ? 'unavailable' : !variant.availableForSale ? 'soldOut' : low ? 'lowStock' : 'inStock'
  const label = addable ? 'add' : !variant ? 'selectOptions' : !variant.availableForSale ? 'soldOut' : 'unavailable'
  const stats = [{ name: t('product.price'), count: undefined }, ...choosable.slice(0, 2).map(option => ({ name: option.name, count: option.values.length }))]
  const errors = [...form.errors.userErrors, ...form.errors.warnings, ...form.errors.networkErrors]
  const enabled = compact || !choosing
  const busy = pending || (!variant && loading)

  useEffect(() => { setQuantity(q => Math.min(q, max)) }, [max])

  useEffect(() => {
    if (compact || !cartForm.current) return
    const observer = new ResizeObserver(([entry]) => {
      document.body.style.setProperty('--buy-bar-height', `${entry.borderBoxSize[0]?.blockSize ?? 0}px`)
    })
    observer.observe(cartForm.current)
    return () => {
      observer.disconnect()
      document.body.style.removeProperty('--buy-bar-height')
    }
  }, [compact])

  const describe = () => ({
    product: product.title,
    options: Object.fromEntries(choosable.map(option => [option.name, option.values.map(value => value.name)])),
    selected: Object.fromEntries(choosable.map(option => [option.name, option.values.find(value => value.selected)?.name ?? null])),
    price: formatMoney(price, { locale }).toString(),
    ...(isDiscounted(price, compareAtPrice) && { compareAtPrice: formatMoney(compareAtPrice, { locale }).toString() }),
    available: addable
  })
  const live = useLatest({ describe, loading, variant, options })

  useTool('select_options', 'Choose options of the product on screen, like its size or color, and get the price and availability of that choice. Use when the user picks a variant, before adding the product to the cart.', {
    type: 'object',
    properties: { options: { type: 'object', additionalProperties: { type: 'string' }, description: 'Option names and the values to choose, like {"Size":"M"}.' } },
    required: ['options']
  }, async ({ options: input }, signal) => {
    const choices = Object.entries(input).map(([name, value]) => {
      const group = options.find(option => option.name.toLowerCase() === name.toLowerCase())
      const match = group?.values.find(item => item.name.toLowerCase() === String(value).toLowerCase())
      if (!group || !match) throw new Error(`"${name}: ${value}" isn't an option of this product. ${JSON.stringify(describe().options)}`)
      return [group.name, match.name] as const
    })
    signal.throwIfAborted()
    const rejected = choices.filter(choice => form.selectOption(...choice).status === 'invalid')
    for (const choice of rejected) {
      const result = form.selectOption(...choice)
      if (result.status === 'invalid') throw new Error(result.reason)
    }
    const settled = await until(() => {
      const state = live.current
      if (state.loading) return false
      const selected = (name: string, value: string) => state.options.find(option => option.name === name)?.values.some(item => item.name === value && item.selected)
      return choices.every(([name, value]) => selected(name, value)) &&
        (state.options.some(option => option.values.some(item => item.selected && !item.exists)) ||
          !!state.variant?.selectedOptions.every(({ name, value }) => selected(name, value)))
    }, signal)
    if (!settled) throw new Error(t('product.unavailable'))
    return live.current.describe()
  }, enabled)

  useTool('add_to_cart', 'Add the product on screen to the cart with its selected options, when the user wants to buy it.', {
    type: 'object', properties: { quantity: { type: 'integer', minimum: 1, maximum: 10, description: 'How many to add, 1 by default.' } }
  }, async ({ quantity: count = 1 }, signal) => {
    if (!Number.isInteger(count) || count < 1 || count > max) throw new Error(`The quantity must be a whole number from 1 to ${max}.`)
    signal.throwIfAborted()
    flushSync(() => setQuantity(count))
    const added = `${count} × ${summary}`
    if (!variant || !cartForm.current || !submitButton.current || submitButton.current.disabled) throw new Error(t('product.unavailable'))
    // 快捷加购弹窗提交后会卸载。直接核对购物车回执，避免读取已卸载表单的 pending 状态。
    const quantityInCart = () => readCart().data.lines.nodes.reduce((sum, line) => line.merchandise?.id === variant.id ? sum + line.quantity : sum, 0)
    const before = quantityInCart()
    const started = Date.now()
    quiet.current = assistantOpen
    try {
      cartForm.current.requestSubmit(submitButton.current)
    } finally {
      quiet.current = false
    }
    const confirmed = await until(() => {
      const cart = readCart()
      return !cart.pending.lines.size && !cart.revalidating && (quantityInCart() !== before || cart.errors.lastUpdatedAt >= started)
    }, signal)
    if (!confirmed) return `Still adding ${added} to the cart, read the cart to check.`
    if (quantityInCart() < before + count) {
      const { errors } = readCart()
      const messages = [...errors.network, ...errors.cart.userErrors, ...errors.cart.warnings,
        ...[...errors.lines.values()].flatMap(group => [...group.userErrors, ...group.warnings])]
      throw new Error(messages.map(error => error.message).join(' ') || t('product.unavailable'))
    }
    return `Added ${added} to the cart.`
  }, enabled && addable && !busy)

  const Heading = compact ? 'h2' : 'h1'
  return (
    <div className={cn(
      'flex flex-col',
      !compact && 'lg:min-h-[calc(100vh-var(--ui-header-height))]'
    )}>
      <div className={cn('flex-1 px-10 pt-8', compact ? 'pb-6' : 'pb-8')}>
        <div className="text-center">
          <Heading className={cn(
            'font-medium text-highlighted',
            compact ? 'text-3xl' : 'text-4xl sm:text-[40px]/[1.1]'
          )}>{product.title}</Heading>
          {!!selection.length && <p className="mt-2 text-[15px] text-muted">{selection.join(' · ')}</p>}
          {product.isGiftCard && (
            <span className={cn(
              'mt-3 inline-flex h-6 items-center rounded-full bg-elevated px-2.5',
              'text-xs font-medium text-toned'
            )}>{t('product.giftCard')}</span>
          )}
        </div>
        {!compact && (
          <dl className="mt-5 mb-6 grid auto-cols-fr grid-flow-col text-center">
            {stats.map(stat => (
              <div key={stat.name} className="flex min-w-0 flex-col-reverse px-2">
                <dt className="mt-0.5 truncate text-xs text-muted">{stat.name}</dt>
                <dd className="text-[26px]/[1.3] font-medium tracking-[-0.01em] text-highlighted">
                  {stat.count ?? <ProductPrice price={price} compareAtPrice={compareAtPrice} discount className="justify-center" />}
                </dd>
              </div>
            ))}
          </dl>
        )}
        <ProductOptions product={product} compact={compact} />
        <p aria-live="polite" className={cn(
          'flex items-center justify-center gap-2 text-[13px] text-muted',
          'before:size-1.5 before:rounded-full',
          !variant?.availableForSale ? 'before:bg-(--ui-text-dimmed)'
            : low ? 'before:bg-warning' : 'before:bg-success',
          choosable.length > 0 && 'mt-4'
        )}>
          {t(`product.${availability}`, { count: variant?.quantityAvailable ?? 0 })}
        </p>
        {!!complementary?.length && <Complementary products={complementary} />}
      </div>
      <form ref={cartForm} className={cn(
        'sticky bottom-0 z-10 border-t border-default bg-default/94',
        'px-10 pt-4 pb-6 backdrop-blur-sm'
      )} {...form.formProps({ beforeSubmit: event => {
        if (!addable || busy) return event.preventDefault()
        if (!quiet.current) show(returnFocus)
        onSubmit?.()
      } })}>
        <input type="hidden" {...register('merchandiseId', {})} />
        <input type="hidden" {...register('quantity', { value: quantity })} />
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <span className="min-w-0 truncate text-sm text-muted">{quantity} × {summary}</span>
          <ProductPrice price={multiply(price, quantity)} compareAtPrice={compareAtPrice && multiply(compareAtPrice, quantity)} className="shrink-0 text-xl font-medium text-highlighted" />
        </div>
        <div className="flex items-center gap-2">
          <div className={cn(
            'relative flex w-26 shrink-0 items-center justify-between rounded-md',
            'has-focus-visible:outline-3'
          )}>
            <QuantityButton disabled={quantity <= 1} onClick={() => setQuantity(quantity - 1)} />
            <input aria-label={t('product.quantity')} className={cn(
              'pointer-events-none w-full bg-transparent px-10 py-1.5',
              'text-center text-[15px] focus:outline-none'
            )}
              readOnly role="spinbutton" aria-valuenow={quantity} aria-valuemin={1} aria-valuemax={max} value={quantity}
              onKeyDown={event => {
                if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
                event.preventDefault()
                const next = event.key === 'Home' ? 1 : event.key === 'End' ? max : quantity + (event.key === 'ArrowUp' ? 1 : -1)
                setQuantity(Math.max(1, Math.min(max, next)))
              }} />
            <QuantityButton increase disabled={quantity >= max} onClick={() => setQuantity(quantity + 1)} />
          </div>
          <button ref={submitButton} {...register('addToCart', {})} disabled={!addable || busy}
            className={cartButton({ intent: 'primary', class: 'min-w-0 flex-1 px-2' })}>
            {busy && <LoaderCircle className="animate-spin" size={16} />}{t(`product.${label}`)}
          </button>
          {!compact && <BuyWithShop product={product} quantity={quantity} />}
        </div>
        {errors.map(error => <p role="alert" key={error.message} className="mt-2.5 text-center text-sm text-error">{error.message}</p>)}
        <p className="mt-2.5 text-center text-xs text-muted">{t('cart.taxes')}</p>
      </form>
    </div>
  )
}
