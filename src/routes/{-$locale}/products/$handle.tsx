import { createFileRoute } from '@tanstack/react-router'
import { catalogHeaders } from '@/lib/cache'
import { pageHead, shopFor } from '@/lib/page'
import { ProductPage } from '@/components/product/Page'
import { loadProduct } from '@/loaders/product'

export const Route = createFileRoute('/{-$locale}/products/$handle')({
  loaderDeps: ({ search }) => search,
  loader: opts => loadProduct(shopFor(opts), opts.params.handle),
  head: pageHead,
  headers: catalogHeaders,
  component: () => <ProductPage data={Route.useLoaderData()} />,
})
