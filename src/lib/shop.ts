import { translator, type Translate } from '@/i18n'
import { markets } from './config'
import { localizedPath, resolvePath } from './urls'

export type MenuItem = {
  kind: 'collection' | 'collections' | 'products' | 'blog' | 'link'
  handle?: string
  label: string
  to: string
  children: MenuItem[]
}
export interface LoaderContext {
  origin: string
  locale: string
  language: string
  country: string
  menu: MenuItem[]
  pathname: string
  search: string
  path: (url: string) => string
  t: Translate
}

type ShopSettings = { origin: string, locale: string, menu?: MenuItem[] }

export function contextFor({ origin, locale, menu = [] }: ShopSettings, pathname: string, search = ''): LoaderContext {
  const { language, country } = markets.find(m => m.code === locale)!
  return {
    locale, origin, pathname: resolvePath(pathname).pathname, search,
    language, country, menu,
    path: url => localizedPath(locale, url), t: translator(locale),
  }
}
