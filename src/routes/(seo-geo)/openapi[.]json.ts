import { createFileRoute } from '@tanstack/react-router'
import { documentHandlers, apiDescription } from '@/server/seo-geo/discovery'

export const Route = createFileRoute('/(seo-geo)/openapi.json')({
  server: {
    handlers: documentHandlers(apiDescription)
  }
})
