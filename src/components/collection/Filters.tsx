import { useEffect, useRef, useState } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { cn } from 'cn'
import { ArrowRight, X } from 'lucide-react'
import type { Filter } from '@shopify/hydrogen/storefront-api-types'
import { formatMoney, getSortByValue, isFilterInputActive } from '@shopify/hydrogen'
import { useCollection, useCollectionForm } from '@shopify/hydrogen/react'
import { useShop } from '@/hooks/shop'
import { filterChips, filterParam, resultCount, sortOptions } from '@/lib/browse'
import type { Listing } from '@/types/catalog'
import { Choice, FilterGroup } from './FilterFields'

export interface ListingProps {
  data: Listing
  navigate: (search: string) => Promise<void>
}

export function useFilters({ data, navigate }: ListingProps) {
  const { path, pathname, locale, t } = useShop()
  const state = useCollection()
  const options = sortOptions(t, data.handle)
  const count = resultCount(data)
  const sort = state.sortKey ? getSortByValue(state.sortKey, state.reverse) : options[0].value
  const sortLabel = options.find(item => item.value === sort)?.label ?? options[0].label
  const chips = filterChips(state.filters, data, locale, t)
  function link(search: string) {
    return {
      href: path(pathname) + search,
      onClick(event: React.MouseEvent) {
        if (event.metaKey || event.shiftKey || event.ctrlKey || event.altKey) return
        event.preventDefault()
        void navigate(search)
      },
    }
  }
  function chipLinks(drawer = false) {
    return chips.map(chip => <a key={chip.key} {...link(chip.search)} aria-label={t('filters.remove', { filter: chip.label })}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px]',
        'text-highlighted ring ring-accented transition-colors ring-inset',
        'hover:ring-inverted',
      )}>
      <X className={cn('size-3.5', !drawer && 'order-last text-muted')} />{chip.label}
    </a>)
  }
  return { data, chips, chipLinks, state, count, options, sort, sortLabel, link }
}

type FormProps = { filters: ReturnType<typeof useFilters>, close?: () => void }

export function Filters({ filters, close }: FormProps) {
  const { t, path, pathname, locale } = useShop()
  const { data, state, count, chips, chipLinks, options, sort, link } = filters
  const { formProps } = useCollectionForm()
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const cancel = () => {
    clearTimeout(timer.current)
    timer.current = undefined
  }
  useEffect(() => cancel, [])
  const loading = state.status === 'loading'
  const clear = data.term ? '?' + new URLSearchParams({ q: data.term }) : ''
  const currency = data.currencyCode
  const symbol = currency && formatMoney({ amount: '0', currencyCode: currency }, { locale }).currencyNarrowSymbol
  const price = state.filters.find(filter => filter.price)?.price
  const groups = data.filters.map((group: Filter) => {
    const values = group.values.flatMap(item => {
      const param = filterParam(item.input)
      const active = isFilterInputActive(state.filters, item.input)
      return param && (item.count || active) ? [{ ...item, param, active }] : []
    })
    return { ...group, values, active: values.filter(item => item.active).length }
  }).filter(group => group.type === 'PRICE_RANGE' || group.values.length)
  const [expanded] = useState(() => new Set(groups
    .filter((group, i) => i < 2 || group.active || (group.type === 'PRICE_RANGE' && price)).map(group => group.id)))
  const name = close ? 'filters-title' : 'static-filters-title'
  const heading = <h2 id={name} className="flex-1 text-xl font-medium">{t('filters.label')}</h2>
  function priceInput(min: boolean) {
    const value = min ? price?.min : price?.max
    return <label className="relative flex items-center">
      <span aria-hidden className="pointer-events-none absolute start-3.5 text-muted">{symbol}</span>
      <input type="number" inputMode="decimal" step="any" min={0} defaultValue={value ?? ''}
        ref={node => {
          if (node && document.activeElement !== node) node.value = String(value ?? '')
        }}
        name={min ? 'filter.v.price.gte' : 'filter.v.price.lte'} aria-label={t(min ? 'filters.price.minimum' : 'filters.price.maximum', { currency })}
        className={cn(
          'h-12 w-full min-w-0 rounded-md ps-10 pe-3.5 text-[15px]',
          'ring ring-accented ring-inset focus-visible:ring-2',
          'focus-visible:ring-inverted focus-visible:outline-none',
        )}
        onInput={event => {
          const form = event.currentTarget.form
          cancel()
          if (!form) return
          const values = new FormData(form)
          const changed = (key: string, applied?: number | null) => {
            const raw = values.get('filter.v.price.' + key)
            return raw ? Number(raw) !== applied : applied != null
          }
          if (changed('gte', price?.min) || changed('lte', price?.max)) {
            timer.current = setTimeout(() => { if (form.isConnected) form.requestSubmit() }, 350)
          }
        }} />
    </label>
  }
  return <form method="get" action={path(pathname)} aria-labelledby={name} className="flex size-full min-h-0 flex-col bg-default"
    {...formProps({
      beforeSubmit: event => {
        // 单选和复选已即时提交，只有价格输入还在等待时，应用按钮才需要补交。
        if (event.nativeEvent.submitter) {
          if (timer.current === undefined) event.preventDefault()
          close?.()
        }
        cancel()
      },
    })}>
    {data.term && <input type="hidden" name="q" value={data.term} />}
    <div className={cn(
      'flex h-(--ui-header-height) shrink-0 items-center gap-4',
      'border-b border-transparent px-8',
    )}>
      {close ? <Dialog.Title render={heading}>{t('filters.label')}</Dialog.Title> : heading}
      {!!chips.length && <a {...link(clear)} className="link-underline text-sm font-medium text-highlighted">{t('filters.clear')}</a>}
      {close
        ? <button type="button" onClick={close} aria-label={t('filters.close')}
            className="-me-2 grid size-10 place-items-center rounded-md hover:bg-inverted/6"><X className="size-5" /></button>
        : <a href="#close" aria-label={t('filters.close')}
            className="-me-2 grid size-10 place-items-center rounded-md hover:bg-inverted/6"><X className="size-5" /></a>}
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      {!!chips.length && <section className="border-b border-default px-8 py-6">
        <h3 className="mb-3.5 text-[15px] font-medium">{t('filters.applied')}</h3>
        <div className="flex flex-wrap gap-2">{chipLinks(true)}</div>
      </section>}
      <FilterGroup label={t('sort.label')} layout="sort" loading={loading} open>
        {options.map(option => <Choice key={option.value} type="radio" name="sort_by"
          value={option.value} checked={option.value === sort}>
          {option.label}
        </Choice>)}
      </FilterGroup>
      {groups.map(group => <FilterGroup key={group.id} label={group.label} active={group.active}
        loading={loading} open={expanded.has(group.id)} layout={group.type === 'PRICE_RANGE' ? 'price' : 'list'}>
        {group.type === 'PRICE_RANGE' ? <>
          {priceInput(true)}
          <span aria-hidden className="text-muted">{t('price.to')}</span>
          {priceInput(false)}
        </> : group.values.map(item => <Choice key={item.id} type="checkbox" {...item.param}
          checked={item.active} exclusive={group.type === 'BOOLEAN'}>
          {item.swatch?.color && <span aria-hidden className="size-4 shrink-0 rounded-full ring ring-inverted/10 ring-inset"
            style={{ backgroundColor: item.swatch.color }} />}
          {item.label}<span className="ms-auto text-[13px] text-muted">{item.count}</span>
        </Choice>)}
      </FilterGroup>)}
    </div>
    <div className="shrink-0 border-t border-default px-8 pt-5 pb-7">
      {count !== undefined && <p role="status" className="mb-3.5 text-sm text-muted">{t('collection.results', { count })}</p>}
      <button type="submit" className={cn(
        'flex h-12 w-full items-center justify-between rounded-md bg-primary/86 px-5',
        'text-[15px] font-medium text-inverted transition-colors hover:bg-primary',
      )}>{t('filters.apply')}<ArrowRight className="size-4" /></button>
    </div>
  </form>
}
