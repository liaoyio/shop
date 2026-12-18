import { createFileRoute } from '@tanstack/react-router'
import { documentMethods, documentOrigin } from '@/server/seo-geo/discovery'
import { sitemap } from '@/server/seo-geo/sitemap'

export const Route = createFileRoute('/(seo-geo)/__sitemap__/{$market}.xml')({
  server: {
    handlers: {
      ...documentMethods,
      GET: ({ params }) => sitemap(documentOrigin(), params.market)
    }
  }
})
