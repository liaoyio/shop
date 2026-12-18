import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/{-$locale}/account/')({
  beforeLoad: () => {
    throw redirect({ to: '/{-$locale}/account/orders', replace: true })
  }
})
