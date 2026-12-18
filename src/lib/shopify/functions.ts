import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { customer } from '@/server/shopify/customer'
import { runQuery, changeCountry } from '@/server/shopify/operations'
import { readHtml } from '@/server/shopify/html'

const query = z.object({
  query: z.string().min(1),
  variables: z.record(z.string(), z.unknown()).optional(),
  cache: z.enum(['short', 'long', 'none']).optional(),
  locale: z.string().optional()
})

export const htmlQuery = z.object({
  type: z.enum(['page', 'article', 'policy']),
  handle: z.string().min(1),
  blog: z.string().optional(),
  language: z.string().regex(/^[A-Z]{2,3}$/),
  country: z.string().regex(/^[A-Z]{2}$/)
}).refine(input => input.type !== 'article' || !!input.blog)

export type ShopQuery = z.infer<typeof query>
export type HtmlQuery = z.infer<typeof htmlQuery>

// 查询可能带搜索词或地址，只通过 POST 提交。服务端还会核对操作白名单和市场。
export const queryStorefront = createServerFn({ method: 'POST' })
  .validator(query)
  .handler(({ data }) => runQuery(data, 'storefront'))

export const queryCustomer = createServerFn({ method: 'POST' })
  .validator(query)
  .handler(({ data }) => runQuery(data, 'customer'))

export const customerSession = createServerFn({ method: 'GET' })
  .validator(z.string().optional())
  .handler(({ data }) => customer.session(data))

export const queryHtml = createServerFn({ method: 'GET', strict: { output: false } })
  .validator(htmlQuery)
  .handler(({ data }) => readHtml(data))

export const updateCartCountry = createServerFn({ method: 'POST' })
  .validator(z.object({ locale: z.string(), countryCode: z.string() }))
  .handler(({ data }) => changeCountry(data.locale, data.countryCode))
