import { createFileRoute } from '@tanstack/react-router'
import { methodNotAllowed } from '@/server/http'
import { shopifyEndpoint } from '@/server/shopify/routes'

export const Route = createFileRoute('/{-$locale}/api/cart')({
  server: {
    handlers: {
      GET: () => shopifyEndpoint('cart'),
      POST: () => shopifyEndpoint('cart'),
      ANY: () => methodNotAllowed('GET, HEAD, POST')
    }
  }
})
