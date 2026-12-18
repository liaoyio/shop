import { useEffect } from 'react'
import { cn } from 'cn'
import { AnalyticsEvent } from '@shopify/hydrogen'
import { Search } from 'lucide-react'
import { Browser } from '@/components/collection/Browser'
import { ListingHeader } from '@/components/collection/ListingHeader'
import { useShop } from '@/hooks/shop'
import type { loadSearch } from '@/loaders/catalog'

type SearchData = Awaited<ReturnType<typeof loadSearch>>

export function SearchPage({ data }: { data: SearchData }) {
  const { t, path } = useShop()
  const { listing, term } = data
  const totalCount = listing?.totalCount
  useEffect(() => {
    if (term && totalCount !== undefined) {
      window.Shopify?.analytics?.publish(AnalyticsEvent.SEARCH_VIEWED, { searchTerm: term, searchResults: { totalCount } })
    }
  }, [term, totalCount])
  return <div className="shop-container pb-24">
    <ListingHeader title={t('search.label')}>
      <form method="get" action={path('/search')} role="search" className="mx-auto mt-7 flex max-w-160 gap-2">
        <label className="relative flex min-w-0 grow items-center">
          <Search className="absolute start-4 size-5 text-muted" />
          <input key={term} name="q" type="search" defaultValue={term} placeholder={t('search.placeholder')} aria-label={t('search.label')}
            autoComplete="off" className={cn(
              'h-13 w-full rounded-md bg-elevated ps-12 pe-3.5 text-base transition-shadow',
              'hover:ring hover:ring-accented hover:ring-inset',
              'focus-visible:ring-2 focus-visible:ring-inverted focus-visible:ring-inset',
              'focus-visible:outline-none [&::-webkit-search-cancel-button]:appearance-none',
            )} />
        </label>
        <button type="submit" className={cn(
          'h-13 rounded-md bg-primary/86 px-7 text-sm font-medium text-inverted',
          'transition-colors hover:bg-primary',
        )}>{t('search.submit')}</button>
      </form>
      <p role="status" className="mt-4 text-[15px] text-muted">{listing ? t('search.count', { term, count: totalCount }) : t('search.prompt')}</p>
    </ListingHeader>
    {listing && <Browser data={listing} />}
  </div>
}
