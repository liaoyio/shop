import { handleShopifyRedirects, StorefrontApiError } from '@shopify/hydrogen'
import { siteUrl } from '@/lib/config'
import { HttpError } from './request'
import { routes } from '@/server/shopify/storefront'
import type { RequestContext } from './context'
import { privateHeaders } from './http'
import { links } from '@/server/seo-geo/discovery'

export async function afterPage({ request, storefront, document }: RequestContext, response: Response) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return
  const { path, negotiable } = document
  if (response.status === 404 && !/^\/(?:_|api\/|account\/)/.test(path)) {
    return handleShopifyRedirects({ request, storefrontClient: await storefront.client(), routeTemplates: routes })
  }
  if (negotiable && response.status === 200) response.headers.append('link', links(siteUrl || storefront.site, path))
}

export function storefrontError(error: unknown, request: Request) {
  if (error instanceof Response || request.signal.aborted) throw error
  const status = error instanceof HttpError ? error.status : error instanceof StorefrontApiError && error.status === 429 ? 429 : 502
  const message = error instanceof HttpError ? error.message : status === 429 ? 'Too many requests' : 'Store unavailable'
  if (status >= 500) console.error('Storefront request failed', new URL(request.url).pathname, error instanceof Error ? error.name : 'Error')
  const headers = new Headers()
  privateHeaders(headers)
  return Response.json({ statusCode: status, statusMessage: message, message }, { status, headers })
}
