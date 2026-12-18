import { createFileRoute } from '@tanstack/react-router'
import { Profile } from '@/components/account/Profile'
import { loadProfile } from '@/loaders/account'
import { pageHead } from '@/lib/page'

export const Route = createFileRoute('/{-$locale}/account/profile')({
  loader: ({ context }) => loadProfile(context.locale),
  head: pageHead,
  component: () => <Profile customer={Route.useLoaderData().customer}/>
})
