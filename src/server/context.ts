import { createRequestCustomer } from '@/server/shopify/customer'
import { createRequestStorefront } from '@/server/shopify/storefront'
import { classify } from './http'

export interface Bindings {
  CF_VERSION_METADATA?: { id: string }
  PUBLIC_STORE_DOMAIN?: string
  PUBLIC_STOREFRONT_API_TOKEN?: string
  PRIVATE_STOREFRONT_API_TOKEN?: string
  PUBLIC_STOREFRONT_ID?: string
  PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID?: string
  PUBLIC_SHOP_ID?: string
  SESSION_SECRET?: string
  TURNSTILE_SECRET_KEY?: string
  AI_GATEWAY_API_KEY?: string
  ASSISTANT_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> }
  ENVIRONMENT?: string
}

export type WaitUntil = (promise: Promise<unknown>) => void

export function createRequestContext(request: Request, env: Bindings, waitUntil: WaitUntil, document = classify(request)) {
  const { shared } = document
  const storefront = createRequestStorefront(request, env, waitUntil, shared)
  const customer = createRequestCustomer(request, env, storefront, shared)
  return { request, env, waitUntil, document, shared, storefront, customer }
}

export type RequestContext = ReturnType<typeof createRequestContext>
