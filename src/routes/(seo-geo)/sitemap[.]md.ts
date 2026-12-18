import { createFileRoute } from '@tanstack/react-router'
import { documentHandlers, index } from '@/server/seo-geo/discovery'

export const Route = createFileRoute('/(seo-geo)/sitemap.md')({
  server: {
    handlers: documentHandlers(site => index(site, 'map'))
  }
})
