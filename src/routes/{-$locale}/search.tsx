import { createFileRoute } from '@tanstack/react-router'
import { SearchPage } from '@/components/search/Page'
import { loadSearch } from '@/loaders/catalog'
import { pageHead } from '@/lib/page'

export const Route = createFileRoute('/{-$locale}/search')({
  loaderDeps: ({ search }) => search,
  loader: ({ context, location }) => loadSearch(context.locale, location.searchStr),
  head: pageHead,
  component: () => <SearchPage data={Route.useLoaderData()} />,
})
