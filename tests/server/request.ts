import { AsyncLocalStorage } from 'node:async_hooks'
import type { RequestContext } from '@/server/context'

// Vitest 不经过 Start 的请求入口，按请求绑定服务，允许测试并发交错执行。
const requests = new AsyncLocalStorage<RequestContext>()

export function inRequest<T>(context: RequestContext, run: () => T) {
  return requests.run(context, run)
}

export const getGlobalStartContext = () => requests.getStore()
