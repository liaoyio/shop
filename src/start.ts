import { createCsrfMiddleware, createMiddleware, createStart } from '@tanstack/react-start'
import { discovery } from '@/server/seo-geo/discovery'
import { shopify } from '@/server/shopify/routes'
import { afterPage, storefrontError } from '@/server/middleware'

const csrf = createCsrfMiddleware({ filter: ({ handlerType }) => handlerType === 'serverFn' })

const pages = createMiddleware().server(async ({ context, handlerType, next }) => {
  if (handlerType === 'serverFn') return next()
  // 全局中间件执行时尚不能读取 getGlobalStartContext，直接使用入口注入的服务。
  const { document, request, storefront } = context
  try {
    const response = document.markdown || document.raw
      ? await discovery(request, storefront, document)
      : await shopify(context)
    if (response) return response
    const result = await next()
    return await afterPage(context, result.response) ?? result
  } catch (error) {
    return storefrontError(error, request)
  }
})

export const startInstance = createStart(() => ({
  requestMiddleware: [csrf, pages]
}))
