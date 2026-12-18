import { createFileRoute } from '@tanstack/react-router'
import { HomePage } from '@/components/home/Page'
import { loadHome } from '@/loaders/catalog'
import { pageHead } from '@/lib/page'
import { catalogHeaders } from '@/lib/cache'

export const Route = createFileRoute('/{-$locale}/')({
  loader: ({ context }) => loadHome(context.locale),
  head: pageHead,
  headers: catalogHeaders,
  component: () => <HomePage data={Route.useLoaderData()} />,
})
