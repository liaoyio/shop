import { useEffect, useState } from 'react'
import { accountEnabled } from '@/lib/config'
import { customer } from '@/lib/shopify/customer'
import type { CustomerSession } from '@/types/account'

export function useCustomerSession(locale: string, initial?: CustomerSession) {
  const [session, setSession] = useState(initial)
  useEffect(() => {
    if (!accountEnabled) return
    let pending: AbortController | undefined
    async function refresh() {
      pending?.abort()
      if (document.hidden) return
      pending = new AbortController()
      const { signal } = pending
      const next = await customer.session(locale, signal).catch(() => undefined)
      if (signal.aborted || !next) return
      // 会话变化时丢弃当前页的购物车、账户数据和路由缓存。
      if (!session) setSession(next)
      else if (session.isLoggedIn !== next.isLoggedIn || session.startedAt !== next.startedAt) location.reload()
    }
    if (!session) void refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => {
      pending?.abort()
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [locale, session])
  return session
}
