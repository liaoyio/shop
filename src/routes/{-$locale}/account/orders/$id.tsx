import { createFileRoute } from '@tanstack/react-router'
import { loadOrder } from '@/loaders/account'
import { Order } from '@/components/account/Order'
import { pageHead } from '@/lib/page'

export const Route = createFileRoute('/{-$locale}/account/orders/$id')({
  params: { parse: params => /^\d+$/.test(params.id) ? params : false },
  loader: ({ context, params }) => loadOrder(context.locale, params.id),
  head: pageHead,
  component: () => <Order order={Route.useLoaderData().order}/>
})
