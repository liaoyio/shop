import { createFileRoute } from '@tanstack/react-router'
import { methodNotAllowed } from '@/server/http'
import { customerApi } from '@/server/shopify/routes'

export const Route = createFileRoute('/{-$locale}/account/customer/api/$version/graphql')({
  server: {
    handlers: {
      POST: ({ params }) => customerApi(params.version),
      ANY: () => methodNotAllowed('POST')
    }
  }
})
