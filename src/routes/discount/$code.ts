import { createFileRoute } from '@tanstack/react-router'
import { methodNotAllowed } from '@/server/http'
import { discount } from '@/server/shopify/routes'

export const Route = createFileRoute('/discount/$code')({
  server: {
    handlers: {
      GET: ({ params }) => discount(params.code),
      ANY: () => methodNotAllowed('GET, HEAD')
    }
  }
})
