import { createFileRoute } from '@tanstack/react-router'
import { methodNotAllowed } from '@/server/http'
import { shopifyEndpoint } from '@/server/shopify/routes'

export const Route = createFileRoute('/{-$locale}/api/predictive-search')({
  server: {
    handlers: {
      GET: () => shopifyEndpoint(),
      ANY: () => methodNotAllowed('GET, HEAD')
    }
  }
})
