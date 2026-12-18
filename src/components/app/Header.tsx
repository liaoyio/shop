import { cn } from 'cn'
import { AccountMenu } from '@/components/account/Menu'
import { CartTrigger } from '@/components/cart/Trigger'
import { SearchTrigger } from '@/components/search/Modal'
import { useShop } from '@/hooks/shop'
import type { LayoutData } from '@/loaders/layout'
import { LocaleSelect } from './LocaleSelect'
import { Logo } from './Logo'
import { DesktopNav, MobileNav } from './Navigation'

export function Header({ layout }: { layout: LayoutData }) {
  const { t } = useShop()
  const actions = <>
    <SearchTrigger/>
    <LocaleSelect countries={layout.countries}/>
    <AccountMenu initialSession={layout.initial?.session}/>
    <CartTrigger/>
  </>
  return <>
    <a href="#main" className="fixed start-3 top-3 z-100 bg-white p-2 not-focus:sr-only" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus({ preventScroll: true }) }}>{t('header.skipToContent')}</a>
    <header className={cn(
      'sticky top-0 z-50 flex h-(--ui-header-height) items-center justify-between',
      'gap-3 bg-white px-6'
    )}>
      <div className="flex flex-1"><Logo/></div>
      <DesktopNav/>
      <div className="flex flex-1 items-center justify-end gap-0.5">
        {actions}<MobileNav actions={actions}/>
      </div>
    </header>
  </>
}
