import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useShop } from '@/hooks/shop'
import type { Translate } from '@/i18n'
import type { MenuItem } from '@/lib/shop'

type MenuLinkProps = { to: string, children: ReactNode, className?: string, 'aria-expanded'?: boolean }

export function MenuLink({ to, ...props }: MenuLinkProps) {
  const { path } = useShop()
  if (/^\/(?!\/)[^?#]*$/.test(to)) return <Link to={path(to)} {...props} />
  return <a href={path(to)} {...props} />
}

export function menuOverviewLinks(item: MenuItem, t: Translate) {
  if (!item.to || item.to.startsWith('#')) return []
  return [{ to: item.to, label: item.kind === 'collection' ? t('megaMenu.shopAll', { title: item.label }) :
    ['collections','products'].includes(item.kind) ? t('megaMenu.allProducts') : t('megaMenu.viewAll') }]
}
