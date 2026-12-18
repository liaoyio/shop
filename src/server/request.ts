import { getGlobalStartContext } from '@tanstack/react-start'
import type { RequestContext } from './context'

export function getRequestContext(): RequestContext {
  const context = getGlobalStartContext()
  if (!context) throw new Error('A server request is required')
  return context
}

export class HttpError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

export function assertOrigin(request: Request) {
  const origin = request.headers.get('origin')
  const site = request.headers.get('sec-fetch-site')
  if ((site && site !== 'same-origin' && site !== 'none') || (origin && origin !== new URL(request.url).origin)) {
    throw new HttpError(403, 'Forbidden')
  }
}
