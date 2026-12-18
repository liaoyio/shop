import { useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Dialog } from '@base-ui/react/dialog'
import { cn } from 'cn'
import { CircleAlert, FileText, LoaderCircle, Search, X } from 'lucide-react'
import { formatMoney, getPredictiveSearchItemUrl, getSearchResultUrl } from '@shopify/hydrogen'
import { usePredictiveSearch, usePredictiveSearchActions } from '@shopify/hydrogen/react'
import { ShopImage } from '@/components/product/Image'
import { useShop } from '@/hooks/shop'

interface Row {
  label: string
  to: string
  image?: { url: string, altText?: string }
  price?: string
}

export function Palette({ suggestions, close }: { suggestions?: any, close: () => void }) {
  const { t, path, locale } = useShop()
  const navigate = useNavigate()
  const { result, status, error } = usePredictiveSearch()
  const { search } = usePredictiveSearchActions()
  const [value, setValue] = useState('')
  const [active, setActive] = useState(0)
  const list = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const term = value.trim()
  const loading = term ? status === 'loading' : suggestions === undefined
  const rows: Row[] = []
  const link = { routes: {}, pathPrefix: path('/'), term: result.term }
  function group(id: string, items: Row[]) {
    if (!items.length) return null
    return <section key={id} className="[&+&]:pt-1" aria-label={id === 'all' ? undefined : t(`search.${id}`)}>
      {id !== 'all' && <h3 className="px-3 pt-2.5 pb-1.5 text-[13px] font-normal text-muted">{t(`search.${id}`)}</h3>}
      {items.map(item => {
        const index = rows.push(item) - 1
        const Icon = id === 'articles' ? FileText : Search
        return <a key={index} role="option" aria-selected={active === index} id={`suggestion-${index}`} tabIndex={-1}
          href={item.to} onPointerMove={() => setActive(index)}
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            select(item)
          }}
          className={cn(
            'flex h-13 items-center gap-3 rounded-md px-3 text-[15px]',
            'aria-selected:bg-elevated',
          )}>
          {item.image
            ? <ShopImage image={item.image} width={40} height={40} crop="center" className="size-10 shrink-0 rounded-md bg-elevated object-cover" />
            : <Icon className="size-10 shrink-0 rounded-md bg-elevated p-2.5 text-muted" />}
          <span className="grow truncate font-medium text-highlighted">{item.label}</span>
          {item.price && <span className="text-sm text-muted">{item.price}</span>}
        </a>
      })}
    </section>
  }
  function select(item: Row) {
    close()
    void navigate({ href: item.to })
  }
  const groups = [
    term && group('all', [{ label: t('search.all', { term }), to: getSearchResultUrl({ baseUrl: path('/search'), term }) }]),
    term && group('queries', result.items.queries.map(query => ({
      label: query.text, to: getPredictiveSearchItemUrl(query, { pathPrefix: path('/') }),
    }))),
    ...(['products', 'collections', 'articles'] as const).map(id => {
      const matches = term ? result.items[id] : suggestions?.[id]?.nodes ?? []
      return group(id, matches.map((match: any) => {
        const variant = match.selectedOrFirstAvailableVariant
        const image = id === 'products' ? variant?.image
          : id === 'articles' && !term ? undefined : match.portraitImage?.reference?.image ?? match.image
        const url = id === 'articles' ? `/blogs/${match.blog.handle}/${match.handle}` : `/${id}/${match.handle}`
        return {
          label: match.title,
          image,
          price: variant?.price && formatMoney(variant.price, { locale }).toString(),
          to: term ? getPredictiveSearchItemUrl(match, link) : path(url),
        }
      }))
    }),
  ]
  return <Dialog.Popup initialFocus={input} className={cn(
    'fixed top-0 left-1/2 z-60 flex h-dvh w-full max-w-160 -translate-x-1/2 flex-col',
    'overflow-hidden bg-default outline-none sm:top-24 sm:h-auto sm:rounded-xl',
    'sm:max-h-[calc(100dvh-10rem)] sm:w-[calc(100vw-2rem)]',
    'sm:shadow-[0_24px_64px_color-mix(in_oklab,var(--ui-bg-inverted)_18%,#0000)]',
  )}>
    <Dialog.Title className="sr-only">{t('search.label')}</Dialog.Title>
    <Dialog.Description className="sr-only">{t('search.description')}</Dialog.Description>
    <div className="relative flex items-center border-b border-default">
      {loading ? <LoaderCircle className="absolute start-5 size-5 animate-spin text-muted" /> : <Search className="absolute start-5 size-5 text-muted" />}
      <input type="search" role="combobox" aria-autocomplete="list" aria-label={t('search.label')} aria-expanded
        aria-controls="suggestions" aria-activedescendant={rows[active] ? `suggestion-${active}` : undefined}
        autoCapitalize="off" autoComplete="off" spellCheck={false} placeholder={t('search.placeholder')}
        ref={input} value={value} onChange={event => {
          setValue(event.target.value)
          search(event.target.value)
          setActive(0)
          list.current?.scrollTo(0, 0)
        }}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing || !rows.length) return
          if (event.key === 'Enter' && rows[active]) {
            event.preventDefault()
            select(rows[active])
          }
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
          event.preventDefault()
          const next = (active + (event.key === 'ArrowUp' ? -1 : 1) + rows.length) % rows.length
          setActive(next)
          document.getElementById(`suggestion-${next}`)?.scrollIntoView({ block: 'nearest' })
        }}
        className={cn(
          'h-15 w-full ps-13 pe-14 text-[17px] outline-none',
          '[&::-webkit-search-cancel-button]:appearance-none',
        )} />
      <Dialog.Close aria-label={t('close')} className={cn(
        'absolute end-3 grid size-9 place-items-center rounded-md',
        'bg-elevated hover:bg-inverted/8',
      )}><X className="size-5" /></Dialog.Close>
    </div>
    <div ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 sm:flex-auto" id="suggestions" role="listbox" aria-busy={loading}>
      {groups}
      {!rows.length && !loading && <p role="status" className="px-3 py-10 text-center text-[15px] text-muted">{t('search.prompt')}</p>}
    </div>
    {error && <div role="alert" className="flex gap-3 bg-error/10 p-4 text-sm text-error"><CircleAlert className="size-5" /><div>{t('search.error')}<p>{error}</p></div></div>}
  </Dialog.Popup>
}
