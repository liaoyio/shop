import { defaults, seal, unseal } from 'iron-webcrypto'
import type { ShopifyRouteHandlerContext } from '@shopify/hydrogen'

// Keep the existing seven-day __Host-session cookie readable through a rollout or rollback.
const name = '__Host-session'
const ttl = 7 * 86400 * 1000
const options = { ...defaults, ttl }
interface Session {
  id: string
  createdAt: number
  data: Record<string, unknown>
}

export function cookie(request: Request, key: string) {
  const entry = request.headers.get('cookie')?.split(/;\s*/).find(value => value.startsWith(key + '='))
  if (!entry) return
  try { return decodeURIComponent(entry.slice(key.length + 1)) } catch { return }
}

export async function sessionManager(request: Request, password: string) {
  if (password.length < 32 || password === 'A_RANDOM_32_CHARACTER_OR_LONGER_SECRET') {
    throw new Error('SESSION_SECRET must contain at least 32 random characters')
  }
  const value = cookie(request, name)
  const previous = value ? await unseal(crypto as unknown as Parameters<typeof seal>[0], value, password, options).catch(() => null) as Session | null : null
  const session: Session = previous?.data && previous.createdAt > Date.now() - ttl
    ? previous
    : { id: crypto.randomUUID(), createdAt: Date.now(), data: {} }
  let changed = false
  return {
    get startedAt() { return session.createdAt },
    getSessionOrigin: () => new URL(request.url).origin,
    getSessionItem(key: string) { return session.data[key] },
    setSessionItem(key: string, item: unknown) {
      const account = session.data.customerAccount as { tokens?: unknown } | undefined
      if (!account?.tokens) session.createdAt = Date.now()
      session.data[key] = item
      changed = true
    },
    removeSessionItem(key: string) {
      delete session.data[key]
      changed = true
    },
    async commit() {
      if (!changed) return
      const clear = !Object.keys(session.data).length
      const value = clear ? '' : await seal(crypto as unknown as Parameters<typeof seal>[0], session, password, options)
      const expires = new Date(clear ? 0 : session.createdAt + ttl)
      const header = name + '=' + encodeURIComponent(value) + '; Path=/; Secure; HttpOnly; SameSite=Lax; Expires=' + expires.toUTCString()
      changed = false
      return { 'set-cookie': header }
    }
  } satisfies ShopifyRouteHandlerContext['sessionManager'] & { readonly startedAt: number }
}
