import { createFileRoute } from '@tanstack/react-router'
import { CollectionPage } from '@/components/collection/Page'
import { loadCollection } from '@/loaders/catalog'
import { catalogHeaders } from '@/lib/cache'
import { pageHead, shopFor } from '@/lib/page'

export const Route = createFileRoute('/{-$locale}/collections/$handle/{-$type}')({
  loaderDeps: ({ search }) => search,
  loader: opts => loadCollection(shopFor(opts), opts.params.handle, opts.params.type),
  head: pageHead,
  headers: catalogHeaders,
  component: () => <CollectionPage data={Route.useLoaderData()} />,
})
