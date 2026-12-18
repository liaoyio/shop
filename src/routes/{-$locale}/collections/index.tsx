import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/{-$locale}/collections/')({
  server: {
    handlers: {
      GET: ({ request, context }) => new Response(null, {
        status: 301, headers: { location: context.document.path + '/all' + new URL(request.url).search }
      })
    }
  },
  beforeLoad: () => {
    throw redirect({ to: '/{-$locale}/collections/all', search: true, statusCode: 301, replace: true })
  },
})
