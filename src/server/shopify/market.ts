import type { ShopifyLocale } from '@shopify/hydrogen'
import { defaultLocale, markets } from '@/lib/config'
import { HttpError } from '@/server/request'

export const locales = new Map(markets.map(m => [m.code, m]))

export function market(code: string) {
  const value = locales.get(code)
  if (!value) throw new HttpError(400, 'Unsupported market')
  return { language: value.language, country: value.country } as ShopifyLocale
}

export function localized(path: string) {
  const [, segment, ...rest] = path.split('/')
  const code = segment && segment !== defaultLocale && locales.has(segment) ? segment : defaultLocale
  const prefix = code === defaultLocale ? '' : '/' + code
  return { ...market(code), code, prefix, path: prefix ? '/' + rest.join('/') : path }
}
