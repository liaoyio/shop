import { createFileRoute } from '@tanstack/react-router'
import { documentHandlers } from '@/server/seo-geo/discovery'
import { sitemapIndex } from '@/server/seo-geo/sitemap'

export const Route = createFileRoute('/(seo-geo)/sitemap_index.xml')({
  server: {
    handlers: documentHandlers(sitemapIndex)
  }
})
