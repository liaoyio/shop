import { Link } from '@tanstack/react-router'
import { cva } from 'class-variance-authority'
import { cn } from 'cn'
import type { OptionLinkProps } from '@/components/product/types'
import { useShop } from '@/hooks/shop'
import { selectionSearch } from '@/lib/product'
import { parseSearch } from '@/lib/urls'

const optionButton = cva('relative inline-flex items-center', {
  variants: {
    kind: {
      color: 'size-10 rounded-full inset-ring inset-ring-inverted/12',
      image: 'size-10 rounded-full overflow-hidden',
      card: 'h-12 w-full justify-between px-5 rounded-md text-[15px] text-highlighted',
      tile: cn(
        'h-12 w-full justify-center px-1.5 rounded-md',
        'text-sm whitespace-nowrap text-highlighted'
      )
    },
    selected: { true: 'ring-2 ring-inverted', false: null }
  },
  compoundVariants: [
    { kind: ['color', 'image'], selected: true, class: 'ring-offset-3 ring-offset-bg' },
    { kind: ['card', 'tile'], selected: true, class: 'ring-inset font-medium' },
    { kind: ['card', 'tile'], selected: false, class: 'ring ring-inset ring-accented hover:ring-inverted/45' }
  ]
})

export function OptionLink({ value, kind, product, compact, select, children }: OptionLinkProps) {
  const { t, pathname, search } = useShop()
  const swatch = kind === 'color' || kind === 'image'
  const crossProduct = product.handle !== value.handle
  const label = !value.available && (value.exists || crossProduct)
    ? `${value.name} ${t('product.soldOut')}`
    : swatch ? value.name : undefined
  const style = kind === 'color' ? { background: value.swatch?.color ?? undefined } : undefined
  if (!value.exists && !crossProduct) {
    return (
      <button type="button" style={style} aria-label={label} aria-pressed={value.selected} disabled
        className={cn(
          optionButton({ kind, selected: value.selected }),
          'cursor-not-allowed opacity-30'
        )}>
        {children}
      </button>
    )
  }
  const params = selectionSearch(value.selectedOptions, product.options.map(item => item.name), compact ? '' : search)
  return (
    <Link to="/{-$locale}/products/$handle" params={{ handle: value.handle }}
      state={compact ? { productReferrer: pathname + search } : true}
      search={parseSearch(params.toString())} replace={!compact} preload="intent"
      className={cn(
        optionButton({ kind, selected: value.selected }),
        'transition-shadow duration-200 outline-primary/25 focus-visible:outline-3',
        !value.available && 'opacity-40'
      )}
      style={style} aria-label={label} aria-current={value.selected ? 'true' : undefined}
      onClick={event => {
        if (crossProduct || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        select()
      }}>
      {children}
    </Link>
  )
}
