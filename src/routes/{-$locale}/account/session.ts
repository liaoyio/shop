import { createFileRoute } from '@tanstack/react-router'
import { methodNotAllowed } from '@/server/http'
import { customer } from '@/server/shopify/customer'

export const Route = createFileRoute('/{-$locale}/account/session')({
  server: {
    handlers: {
      GET: async () => {
        const { isLoggedIn, isEnabled } = await customer.session()
        return Response.json({ isLoggedIn, isEnabled })
      },
      ANY: () => methodNotAllowed('GET, HEAD')
    }
  }
})
