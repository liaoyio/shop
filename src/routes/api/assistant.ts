import { createFileRoute } from '@tanstack/react-router'
import { methodNotAllowed } from '@/server/http'

export const Route = createFileRoute('/api/assistant')({
  server: {
    handlers: {
      POST: async () => (await import('@/server/assistant')).assistant(),
      ANY: () => methodNotAllowed('POST')
    }
  }
})
