import { createFileRoute } from '@tanstack/react-router'
import { documentHandlers, apiCatalog } from '@/server/seo-geo/discovery'

export const Route = createFileRoute('/(seo-geo)/.well-known/api-catalog')({
  server: {
    handlers: documentHandlers(apiCatalog)
  }
})
