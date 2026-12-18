import { createFileRoute } from '@tanstack/react-router'
import { HttpError } from '@/server/request'
import { htmlQuery } from '@/lib/shopify/functions'
import { readHtml } from '@/server/shopify/html'
import { methodNotAllowed } from '@/server/http'

export const Route = createFileRoute('/api/shopify-html')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const params = new URL(request.url).searchParams
        const input = htmlQuery.safeParse(Object.fromEntries(params))
        if (!input.success || params.size !== new Set(params.keys()).size) throw new HttpError(400, 'Invalid parameters')
        const data = await readHtml(input.data)
        return Response.json(data, { headers: {
          'Cache-Control': 'public, max-age=0',
          'Cloudflare-CDN-Cache-Control': 'public, max-age=60, stale-while-revalidate=3600, stale-if-error=0'
        } })
      },
      ANY: () => methodNotAllowed('GET, HEAD')
    }
  }
})
