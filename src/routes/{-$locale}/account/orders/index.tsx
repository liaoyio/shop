import { createFileRoute } from '@tanstack/react-router'
import { loadOrders } from '@/loaders/account'
import { Orders } from '@/components/account/Orders'
import { pageHead } from '@/lib/page'

export const Route = createFileRoute('/{-$locale}/account/orders/')({
  loader: ({ context }) => loadOrders(context.locale),
  head: pageHead,
  component: () => <Orders orders={Route.useLoaderData().orders}/>
})
