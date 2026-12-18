import { createFileRoute } from '@tanstack/react-router'
import { documentHandlers, index } from '@/server/seo-geo/discovery'

export const Route = createFileRoute('/(seo-geo)/llms-full.txt')({
  server: {
    handlers: documentHandlers(site => index(site, 'full'))
  }
})
