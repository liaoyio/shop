import { WorkerEntrypoint } from 'cloudflare:workers'
import handler from '@tanstack/react-start/server-entry'
import { createRequestContext, type Bindings, type RequestContext } from '@/server/context'
import { classify, currentRelease, finish, stripCookies } from '@/server/http'

declare module '@tanstack/react-start' {
  interface Register {
    server: {
      requestContext: RequestContext
    }
  }
}

async function serve(request: Request, env: Bindings, execution: ExecutionContext, document: RequestContext['document']) {
  const context = createRequestContext(request, env, promise => execution.waitUntil(promise), document)
  const response = await handler.fetch(request, { context })
  // 等 Start 完成重定向、会话更新和响应头合并后，再决定是否允许共享缓存。
  return finish(response, context)
}

// 只有去掉 Cookie 的公开请求可以进入启用 Workers 缓存的入口。
export class PublicStorefront extends WorkerEntrypoint<Bindings> {
  async fetch(request: Request) {
    const document = classify(request)
    if (!document.shared) return new Response(null, { status: 403, headers: { 'cache-control': 'no-store' } })
    const response = await serve(stripCookies(request), this.env, this.ctx, document)
    if (this.env.CF_VERSION_METADATA) response.headers.set('X-Shop-Version', this.env.CF_VERSION_METADATA.id)
    return response
  }
}

async function publicPage(request: Request, env: Bindings, ctx: ExecutionContext, document: RequestContext['document']) {
  const clean = stripCookies(request)
  const binding = (ctx.exports as { PublicStorefront?: (options: { props: object }) => Fetcher })?.PublicStorefront
  const render = () => serve(clean, env, ctx, document)
  if (!binding || import.meta.env.DEV) return render()
  const props = { origin: new URL(request.url).origin, markdown: document.markdown, version: env.CF_VERSION_METADATA?.id }
  const response = await binding({ props }).fetch(clean)
  return currentRelease(response, env, render)
}

export default {
  async fetch(request: Request, env: Bindings, ctx: ExecutionContext) {
    const document = classify(request)
    if (!document.shared) return serve(request, env, ctx, document)
    const response = await publicPage(request, env, ctx, document)
    if (!document.negotiable || document.explicit) return response
    // 边缘缓存已按 markdown 区分格式。只给下游添加 Vary，避免按每种浏览器拆分缓存。
    const result = new Response(response.body, response)
    result.headers.append('Vary', 'Accept, User-Agent')
    return result
  }
}
