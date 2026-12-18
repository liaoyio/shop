import { useEffect, useState } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { useHydrated } from '@tanstack/react-router'
import { cn } from 'cn'
import { SlidersHorizontal } from 'lucide-react'
import { useShop } from '@/hooks/shop'
import { Filters, useFilters, type ListingProps } from './Filters'

export function Toolbar(props: ListingProps) {
  const { t } = useShop()
  const [open, setOpen] = useState(false)
  const hydrated = useHydrated()
  const filters = useFilters(props)
  const { chips, count, sortLabel, chipLinks } = filters
  useEffect(() => {
    // 脚本加载期间点击的锚点由原生表单接住，接管后切换到同一个筛选抽屉。
    if (window.location.hash === '#filters') {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
      setOpen(true)
    }
  }, [])
  return <>
    <div className={cn(
      'flex flex-wrap items-center justify-between gap-3 pt-5 pb-7',
      props.data.term && 'border-t border-default',
    )}>
      <div className="flex flex-wrap items-center gap-2">
        {count !== undefined && !props.data.term && <p role="status" className="me-2 text-[13px] font-medium">{t('collection.results', { count })}</p>}
        {chipLinks()}
      </div>
      <div className="flex items-center gap-4">
        <p className="text-[13px] text-muted">{t('sort.sortedBy', { sort: sortLabel })}</p>
        <a href="#filters" aria-haspopup="dialog" aria-controls={open || !hydrated ? 'filters' : undefined} aria-expanded={open}
          onClick={event => { event.preventDefault(); setOpen(true) }}
          className={cn(
            'inline-flex h-9 items-center gap-2 rounded-full bg-elevated px-4',
            'text-[13px] font-medium text-highlighted transition-colors hover:bg-inverted/8',
          )}>
          <SlidersHorizontal className="size-4" />{t('filters.label')}
          {!!chips.length && <span className={cn(
            'grid h-5 min-w-5 place-items-center rounded-full bg-inverted px-1',
            'text-[11px] text-inverted',
          )}>{chips.length}</span>}
        </a>
      </div>
    </div>
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Backdrop className={cn(
          'fixed inset-0 z-50 bg-inverted/42 transition-opacity duration-250',
          'data-ending-style:opacity-0 data-starting-style:opacity-0',
        )} />
        <Dialog.Popup id="filters" className={cn(
          'fixed inset-y-0 end-0 z-60 flex w-full flex-col overflow-hidden sm:max-w-120',
          'bg-default outline-none transition-transform duration-250',
          'data-ending-style:translate-x-full data-starting-style:translate-x-full',
        )}>
          <Dialog.Description className="sr-only">{t('filters.description')}</Dialog.Description>
          <Filters filters={filters} close={() => setOpen(false)} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
    {!hydrated && <aside id="filters" className={cn(
      'fixed inset-y-0 end-0 z-50 hidden w-full flex-col target:flex sm:max-w-120',
      'shadow-[0_0_0_100vmax_color-mix(in_oklab,var(--ui-bg-inverted)_42%,transparent)]',
    )}>
      <Filters filters={filters} />
    </aside>}
  </>
}
