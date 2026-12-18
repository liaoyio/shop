import { cn } from 'cn'
import { Check, ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'

interface FilterGroupProps {
  label: string
  active?: number
  open: boolean
  loading: boolean
  layout: 'sort' | 'price' | 'list'
  children: ReactNode
}

export function FilterGroup({ label, active, open, loading, layout, children }: FilterGroupProps) {
  return <details className="group border-b border-default" open={open}>
    <summary className={cn(
      'flex h-18 cursor-pointer list-none items-center justify-between gap-4 px-8',
      'text-[15px] font-medium transition-colors hover:bg-muted',
      'focus-visible:outline-3 focus-visible:-outline-offset-3',
      '[&::-webkit-details-marker]:hidden',
    )}>
      {active ? <span>{label}<span className="ms-1 font-normal text-muted">({active})</span></span> : label}
      <ChevronDown className="size-4.5 shrink-0 transition-transform duration-250 group-open:rotate-180" />
    </summary>
    <fieldset aria-busy={loading} className={cn(
      'px-8 pb-7',
      layout !== 'sort' && 'transition-opacity aria-busy:opacity-60',
      layout === 'price'
        ? 'grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3'
        : 'flex flex-col gap-1',
    )}>
      <legend className="sr-only">{label}</legend>
      {children}
    </fieldset>
  </details>
}

interface ChoiceProps {
  type: 'radio' | 'checkbox'
  exclusive?: boolean
  name: string
  value: string
  checked: boolean
  children: ReactNode
}

export function Choice({ type, exclusive, children, ...input }: ChoiceProps) {
  const checkbox = type === 'checkbox'
  return <label className="relative flex h-11 cursor-pointer items-center gap-3.5 text-[15px]">
    <input {...input} type={type}
      className={cn(
        'size-5 shrink-0 cursor-pointer appearance-none border border-(--ui-text-dimmed)',
        'transition-colors checked:border-inverted focus-visible:outline-3',
        checkbox ? 'peer rounded-[5px] checked:bg-inverted' : 'rounded-full checked:border-6',
      )}
      onChange={({ currentTarget }) => {
        if (currentTarget.checked && (exclusive || currentTarget.name === 'filter.v.availability')) {
          for (const peer of currentTarget.form?.elements ?? []) {
            if (peer instanceof HTMLInputElement && peer !== currentTarget && peer.name === currentTarget.name) peer.checked = false
          }
        }
        currentTarget.form?.requestSubmit()
      }} />
    {checkbox && <Check className={cn(
      'pointer-events-none absolute start-1 size-3 text-inverted',
      'opacity-0 peer-checked:opacity-100',
    )} />}
    {children}
  </label>
}
