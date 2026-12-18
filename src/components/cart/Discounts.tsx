import { useLatest } from 'ahooks'
import { cn } from 'cn'
import { Tag, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useCart, useCartDrawer, useCartForm } from '@/hooks/cart'
import { useShop } from '@/hooks/shop'
import { useTool } from '@/hooks/tools'
import { until } from '@/lib/until'
import { cartButton } from './button'

type Rejection = { code: string, message: string }

export function CartDiscounts({ large = false }: { large?: boolean }) {
  const { t } = useShop()
  const { open } = useCartDrawer()
  const { formProps, register } = useCartForm()
  const codes = useCart(state => state.data.discountCodes)
  const pending = useCart(state => state.pending.discountCodes)
  const errors = useCart(state => state.errors.discountCodes)
  const updatedAt = useCart(state => state.errors.discountCodesUpdatedAt)
  const [discount, setDiscount] = useState('')
  const [rejected, setRejected] = useState<Rejection>()
  const applying = useRef<{ code: string, at: number } | null>(null)
  const submit = useRef<HTMLButtonElement>(null)
  const remove = useRef<HTMLButtonElement>(null)
  const id = useId()
  const current = useLatest({ codes, pending, errors, rejected })

  // Shopify 只在首次应用时返回 DISCOUNT_NOT_FOUND，随后仍将无效码留在购物车中。
  useEffect(() => {
    if (!applying.current || updatedAt < applying.current.at) return
    const { code } = applying.current
    applying.current = null
    const found = codes.find(item => item.code.toLowerCase() === code.toLowerCase())
    if (!found) return
    const warning = errors.get(found.code)?.warnings.find(w => w.code === 'DISCOUNT_NOT_FOUND')
    if (warning) setRejected({ code: found.code, message: warning.message })
  }, [updatedAt, errors, codes])

  useEffect(() => {
    const button = remove.current
    if (rejected && button) button.form?.requestSubmit(button)
  }, [rejected])

  const reason = (code: string, groups = errors) => {
    const group = groups.get(code)
    return (group?.userErrors[0] ?? group?.warnings.find(w => w.code !== 'DISCOUNT_NOT_FOUND'))?.message
  }

  const validationError = (code: string) => {
    if (!code) return 'Enter a discount code first.'
    if (codes.some(item => item.code.toLowerCase() === code.toLowerCase())) return `"${code}" is already on the cart.`
  }

  useTool('apply_discount', 'Apply a discount code to the cart. Use when the user has a promo, gift or discount code to use on their order.', {
    type: 'object', properties: { discountCode: { type: 'string' } }, required: ['discountCode']
  }, async ({ discountCode }, signal) => {
    const code = String(discountCode ?? '').trim()
    const invalid = validationError(code)
    if (invalid) return invalid
    signal.throwIfAborted()
    flushSync(() => setDiscount(code))
    const button = submit.current
    if (!button?.form) throw new Error(t('cart.error'))
    button.form.requestSubmit(button)
    const same = (value: string) => value.toLowerCase() === code.toLowerCase()
    const sending = () => [...current.current.pending].some(same)
    await until(sending, signal, 1000)
    if (!await until(() => !sending(), signal)) return 'Still applying the discount code.'
    const latest = current.current
    if (latest.rejected && same(latest.rejected.code)) return latest.rejected.message
    const entry = latest.codes.find(item => same(item.code))
    if (!entry) return `"${code}" wasn't added to the cart.`
    return entry.applicable ? `Applied "${entry.code}".` :
      `"${entry.code}" is on the cart but doesn't apply yet: ${reason(entry.code, latest.errors) ?? "the cart doesn't meet its conditions"}.`
  }, large ? !open : open)

  const visible = codes.filter(item => item.code !== rejected?.code)
  return (
    <div className={cn('w-full', large && !rejected && 'pb-2')}>
      <label htmlFor={id} className={large ? 'mb-2 block text-sm font-medium text-default' : 'sr-only'}>
        {t('cart.discount.label')}
      </label>
      {!!visible.length && (
        <ul className={cn('flex flex-col gap-2', large ? 'mb-2.5' : 'mb-3')}>
          {visible.map(({ code, applicable }, i) => (
            <li key={code} className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px]">
              <form {...formProps()} className={cn(
                'inline-flex h-7 items-center gap-1.5 rounded-full ps-2.5 pe-1',
                'font-semibold transition-opacity',
                applicable ? 'bg-success/10 text-success' : 'bg-elevated text-toned',
                pending.has(code) && 'opacity-50'
              )}>
                <Tag size={14} />{code}
                <input type="hidden" {...register('discountCode', { value: code })} />
                <button type="submit" {...register('discount-remove')} aria-label={t('cart.discount.remove', { code })}
                  aria-describedby={applicable || !pending.has(code) ? `${id}-reason-${i}` : undefined}
                  className="inline-grid size-5.5 place-items-center rounded-full hover:bg-current/10">
                  <X size={12} />
                </button>
              </form>
              {applicable ? <span id={`${id}-reason-${i}`} className="sr-only">{t('cart.discount.applied')}</span>
                : !pending.has(code) && <p id={`${id}-reason-${i}`} className="text-muted">{reason(code) ?? t('cart.discount.notApplicable')}</p>}
            </li>
          ))}
        </ul>
      )}
      <form className="flex gap-2" {...formProps({
        beforeSubmit: event => {
          const code = discount.trim()
          if (validationError(code)) return event.preventDefault()
          applying.current = { code, at: Date.now() }
          setRejected(undefined)
        },
        afterSubmit: () => setDiscount('')
      })}>
        <input id={id} data-base-ui-swipe-ignore {...register('discountCode', { value: discount })}
          autoComplete="off" placeholder={t('cart.discount.placeholder')} aria-invalid={!!rejected} aria-describedby={rejected ? `${id}-error` : undefined}
          onChange={event => { setDiscount(event.target.value); setRejected(undefined) }}
          className={cn(
            'w-full min-w-0 grow rounded-md bg-default px-3.5',
            'text-base/5 text-highlighted placeholder:text-dimmed sm:text-sm',
            'ring ring-inset focus:ring-2 focus:ring-inverted focus:outline-none',
            large ? 'h-11' : 'h-10',
            rejected ? 'ring-error' : 'ring-accented'
          )} />
        <button ref={submit} type="submit" {...register('discount-apply')}
          className={cartButton({ class: cn(
            'shrink-0 text-sm',
            large ? 'h-11 px-5' : 'h-10 px-4.5'
          ) })}>
          {t('cart.discount.apply')}
        </button>
      </form>
      {rejected && (
        <>
          <p className="mt-2 text-sm text-error" id={`${id}-error`} role="alert">{rejected.message}</p>
          <form {...formProps()} hidden>
            <input type="hidden" {...register('discountCode', { value: rejected.code })} />
            <button ref={remove} type="submit" {...register('discount-remove')} />
          </form>
        </>
      )}
    </div>
  )
}
