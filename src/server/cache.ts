import { Cache, createRunWithCache } from '@shopify/hydrogen'
import { getRequestContext } from './request'

type CachePolicy = { maxAge: number, staleWhileRevalidate?: number }

// Hydrogen stores the full retention period in the Cache API and implements SWR itself.
export async function cached<T>(key: string[], policy: CachePolicy, load: () => Promise<T>) {
  const { storefront, waitUntil } = getRequestContext()
  const cache = await storefront.cache
  if (!cache) return load()
  const { maxAge, staleWhileRevalidate = 0 } = policy
  const run = createRunWithCache({ cache, waitUntil })
  const { data } = await run({ key, strategy: Cache({ maxAge, staleWhileRevalidate }) }, async () => {
    const value = await load()
    return { data: { value }, shouldCache: value != null }
  })
  return data.value
}
