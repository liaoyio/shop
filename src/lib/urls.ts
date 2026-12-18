import { defaultLocale, markets } from './config'

export function parseSearch(value: string) {
  const params: Record<string, string | string[]> = Object.create(null)
  for (const [key, item] of new URLSearchParams(value)) {
    const old = params[key]
    params[key] = old == null ? item : [...(Array.isArray(old) ? old : [old]), item]
  }
  return params
}

export function stringifySearch(values: Record<string, unknown>) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) {
    for (const part of Array.isArray(value) ? value : [value]) {
      if (part != null) params.append(key, String(part))
    }
  }
  return params.size ? '?' + params : ''
}

export function localizedPath(locale: string, path: string) {
  if (locale === defaultLocale || !/^\/(?!\/)/.test(path)) return path
  return '/' + locale + (path === '/' ? '' : path)
}

export function marketPath(locale: string, pathname: string, search: string, hash: string) {
  const params = new URLSearchParams(search)
  for (const k of [...params.keys()]) {
    if (k.startsWith('filter.') || ['after', 'before'].includes(k)) params.delete(k)
  }
  return localizedPath(locale, pathname) + (params.size ? '?' + params : '') + hash
}

export function isMarketPrefix(value: string) {
  return value !== defaultLocale && markets.some(market => market.code === value)
}

export function resolvePath(url: string) {
  const pathname = url.replace(/\/+$/, '') || '/'
  const locale = pathname.split('/', 2)[1]
  if (!isMarketPrefix(locale)) return { locale: defaultLocale, pathname }
  return { locale, pathname: pathname.slice(locale.length + 1) || '/' }
}
