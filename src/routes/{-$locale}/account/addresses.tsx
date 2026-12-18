import { createFileRoute } from '@tanstack/react-router'
import { Addresses } from '@/components/account/Addresses'
import { loadAddresses } from '@/loaders/account'
import { pageHead } from '@/lib/page'

export const Route = createFileRoute('/{-$locale}/account/addresses')({
  loader: ({ context }) => loadAddresses(context.locale),
  head: pageHead,
  component: () => <Addresses customer={Route.useLoaderData().customer}/>
})
