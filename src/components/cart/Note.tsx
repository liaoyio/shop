import { cn } from 'cn'
import { LoaderCircle } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useCart, useCartDrawer, useCartForm } from '@/hooks/cart'
import { useShop } from '@/hooks/shop'
import { useTool } from '@/hooks/tools'
import { until } from '@/lib/until'
import { cartButton } from './button'

export function CartNote() {
  const { t } = useShop()
  const { readCart } = useCartDrawer()
  const { formProps, register } = useCartForm()
  const saved = useCart(state => state.data.note ?? '')
  const pending = useCart(state => state.pending.note)
  const error = useCart(state => state.errors.note.userErrors[0]?.message)
  const [note, setNote] = useState(saved)
  const submit = useRef<HTMLButtonElement>(null)
  const id = useId()
  const unchanged = note === saved

  useEffect(() => { if (!pending) setNote(saved) }, [saved, pending])

  useTool('save_note', 'Write a note to the store on the cart, like delivery instructions or a gift message.', {
    type: 'object', properties: { note: { type: 'string' } }, required: ['note']
  }, async ({ note: value }, signal) => {
    if (typeof value !== 'string') throw new Error('Enter a note.')
    if (value === saved) return 'The note is unchanged.'
    signal.throwIfAborted()
    flushSync(() => setNote(value))
    const started = Date.now()
    const button = submit.current
    if (!button?.form) throw new Error(t('cart.error'))
    button.form.requestSubmit(button)
    const confirmed = await until(() => {
      const { data, pending, errors } = readCart()
      return !pending.note && ((data.note ?? '') === value || errors.lastUpdatedAt >= started)
    }, signal)
    if (!confirmed) return 'Still saving the note.'
    const { data, errors } = readCart()
    if ((data.note ?? '') !== value) return errors.note.userErrors[0]?.message ?? errors.network[0]?.message ?? t('cart.error')
    return value ? 'Saved the note.' : 'Removed the note.'
  }, !pending)

  return (
    <form {...formProps({ beforeSubmit: event => { if (unchanged) event.preventDefault() } })} className="w-full">
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-default">{t('cart.note.label')}</label>
      <textarea id={id} rows={3} data-base-ui-swipe-ignore {...register('note', { value: note })}
        placeholder={t('cart.note.placeholder')} className={cn(
          'block w-full min-w-0 resize-y rounded-md bg-default px-3.5 py-3',
          'text-base/5 text-highlighted placeholder:text-dimmed sm:text-sm',
          'ring ring-accented ring-inset',
          'focus:ring-2 focus:ring-inverted focus:outline-none'
        )}
        onChange={event => setNote(event.target.value)} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} />
      {error && <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-error">{error}</p>}
      <button type="submit" ref={submit} {...register('note-update')} disabled={pending} aria-disabled={unchanged || undefined}
        className={cartButton({ class: cn(
          'mt-2.5 h-9 px-4 text-[13px] transition-opacity',
          unchanged && !pending && 'cursor-default opacity-50'
        ) })}>
        {pending && <LoaderCircle size={14} className="animate-spin" />}{t('cart.note.save')}
      </button>
    </form>
  )
}
