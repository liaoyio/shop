import { createFileRoute } from '@tanstack/react-router'
import { documentHandlers } from '@/server/seo-geo/discovery'

export const Route = createFileRoute('/(seo-geo)/sitemap.xml')({
  server: {
    handlers: documentHandlers(() => new Response(null, { status: 307, headers: { location: '/sitemap_index.xml' } }))
  }
})
