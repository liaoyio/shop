import { useEffect, useRef, useState } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { Search } from 'lucide-react'
import { PredictiveSearchProvider } from '@shopify/hydrogen/react'
import { SEARCH_SUGGESTIONS_QUERY } from '@/graphql/search'
import { useShop } from '@/hooks/shop'
import { storefront } from '@/lib/shopify/storefront'
import { Palette } from './Palette'

function Trigger() {
  const { t, path, locale, pathname, search } = useShop()
  const [open, setOpen] = useState(false)
  const [suggestions, setSuggestions] = useState<any>()
  const pending = useRef(false)
  function load() {
    if (pending.current || suggestions) return
    pending.current = true
    void storefront.query(SEARCH_SUGGESTIONS_QUERY, { locale, cache: 'long' })
      .then(({ data }) => setSuggestions(data)).catch(() => setSuggestions(null))
      .finally(() => { pending.current = false })
  }
  useEffect(() => { setOpen(false) }, [pathname, search])
  return <Dialog.Root open={open} onOpenChange={setOpen}>
    <a aria-label={t('search.label')} aria-haspopup="dialog" aria-expanded={open} href={path('/search')}
      className="grid size-10 place-items-center rounded-md transition-colors hover:bg-inverted/6" onPointerEnter={load} onFocus={load}
      onClick={event => {
        if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return
        event.preventDefault()
        setOpen(true)
        load()
      }}>
      <Search className="size-5" />
    </a>
    <Dialog.Portal>
      <Dialog.Backdrop className="fixed inset-0 z-50 bg-inverted/42" />
      <PredictiveSearchProvider types={['QUERY', 'PRODUCT', 'COLLECTION', 'ARTICLE']}>
        <Palette suggestions={suggestions} close={() => setOpen(false)} />
      </PredictiveSearchProvider>
    </Dialog.Portal>
  </Dialog.Root>
}

export function SearchTrigger() {
  const { locale } = useShop()
  return <Trigger key={locale} />
}
