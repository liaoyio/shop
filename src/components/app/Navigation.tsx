import { Dialog } from '@base-ui/react/dialog'
import { Collapsible } from '@base-ui/react/collapsible'
import { useEventListener } from 'ahooks'
import { cva } from 'class-variance-authority'
import { cn } from 'cn'
import { ChevronDown, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useCartDrawer } from '@/hooks/cart'
import { useShop } from '@/hooks/shop'
import type { MenuItem } from '@/lib/shop'
import { Logo } from './Logo'
import { MegaMenu, prefetchMenu } from './MegaMenu'
import { menuOverviewLinks, MenuLink } from './MenuLink'

const navItem = cva('flex items-center rounded-md font-medium', {
  variants: {
    layout: {
      desktop: 'h-9 px-3.5 text-sm hover:bg-inverted/6 aria-expanded:bg-inverted/6',
      mobile: cn(
        'w-full justify-between px-3 py-2.5 text-base text-highlighted',
        'transition-colors hover:bg-elevated data-[status=active]:bg-elevated'
      )
    }
  }
})

export function DesktopNav() {
  const ctx = useShop()
  const { menu, pathname } = ctx
  const [active, setActive] = useState<MenuItem>()
  const trigger = useRef<HTMLElement | null>(null)
  const pointer = useRef('')
  const focusOnOpen = useRef(false)
  useLayoutEffect(() => {
    if (active && focusOnOpen.current) {
      document.querySelector<HTMLElement>('#shop-menu a')?.focus()
      focusOnOpen.current = false
    }
  }, [active])
  useEffect(() => { setActive(undefined) }, [pathname])
  useEffect(() => {
    if (!window.matchMedia('(min-width: 64rem)').matches) return
    const delay = setTimeout(() => { for (const i of menu) if (i.kind !== 'link') void prefetchMenu(i, ctx).catch(() => {}) }, 1200)
    return () => clearTimeout(delay)
  }, [menu, ctx])
  useEventListener('keydown', event => {
    if (event.key !== 'Escape') return
    setActive(undefined)
    trigger.current?.focus()
  }, { enable: !!active })
  return <nav className="hidden items-center gap-0.5 lg:flex" onMouseLeave={() => setActive(undefined)}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setActive(undefined) }}>
    {active && <div className="fixed inset-x-0 top-15 bottom-0 -z-10 bg-black/8 backdrop-blur-[14px]" onPointerEnter={() => setActive(undefined)} onClick={() => setActive(undefined)}/>}
    {menu.map(item => {
      const expandable = item.kind !== 'link' || item.children.length > 0
      const button = item.kind === 'collections' || !item.to || item.to.startsWith('#')
      const highlighted = active === item
      return <div key={item.label} className="flex h-15 items-center"
        onPointerEnter={e => { if (e.pointerType === 'mouse') setActive(expandable ? item : undefined) }}
        onPointerDown={e => { pointer.current = e.pointerType }}
        onClick={e => {
          if (!expandable || e.metaKey || e.ctrlKey || e.shiftKey) return
          if (button || (e.detail && pointer.current !== 'mouse')) {
            e.preventDefault()
            setActive(highlighted ? undefined : item)
          } else setActive(undefined)
        }}
        onKeyDown={e => {
          if (e.key !== 'ArrowDown' || !expandable) return
          e.preventDefault()
          trigger.current = e.target as HTMLElement
          if (highlighted) document.querySelector<HTMLElement>('#shop-menu a')?.focus()
          else { focusOnOpen.current = true; setActive(item) }
        }}>
        {button
          ? <button aria-expanded={expandable ? highlighted : undefined} className={navItem({ layout: 'desktop' })}>{item.label}</button>
          : <MenuLink to={item.to} aria-expanded={expandable ? highlighted : undefined} className={navItem({ layout: 'desktop' })}>{item.label}</MenuLink>}
      </div>
    })}
    {active && <MegaMenu key={active.label} item={active} onClose={() => setActive(undefined)}/>}
  </nav>
}

function MobileItems({ items, nested = false }: { items: MenuItem[], nested?: boolean }) {
  const { t } = useShop()
  return <ul className={nested ? 'ms-5 border-s border-default' : 'grid gap-0.5'}>
    {items.map(item => <li key={item.label} className={nested ? '-ms-px ps-1.5' : undefined}>
      {item.children.length ? <Collapsible.Root>
        <Collapsible.Trigger className={navItem({ layout: 'mobile', class: 'group' })}>
          {item.label}<ChevronDown size={18} className="transition-transform group-aria-expanded:rotate-180"/>
        </Collapsible.Trigger>
        <Collapsible.Panel className={cn(
          'h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200',
          'data-starting-style:h-0 data-ending-style:h-0 motion-reduce:transition-none'
        )}>
          <MobileItems nested items={[
            ...menuOverviewLinks(item, t).map(link => ({ ...link, kind: 'link' as const, children: [] })),
            ...item.children
          ]}/>
        </Collapsible.Panel>
      </Collapsible.Root> : <MenuLink to={item.to} className={navItem({ layout: 'mobile' })}>{item.label}</MenuLink>}
    </li>)}
  </ul>
}

export function MobileNav({ actions }: { actions: ReactNode }) {
  const { menu, pathname, search, t } = useShop()
  const { open: cartOpen } = useCartDrawer()
  const [open, setOpen] = useState(false)
  useEffect(() => { setOpen(false) }, [pathname, search])
  useEffect(() => {
    if (!open) return
    const desktop = window.matchMedia('(min-width: 64rem)')
    const close = () => { if (desktop.matches) setOpen(false) }
    desktop.addEventListener('change', close)
    return () => desktop.removeEventListener('change', close)
  }, [open])
  // 购物车由页面根节点渲染，打开时让出焦点，关闭后保留菜单的展开状态。
  return <Dialog.Root open={open} modal={!cartOpen} onOpenChange={next => { if (!cartOpen) setOpen(next) }}>
    <Dialog.Trigger aria-label={t('header.openMenu')} className="icon-button -me-2.5 lg:hidden"><svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 8h16M4 16h16"/></svg></Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Popup className="fixed inset-0 z-50 flex flex-col bg-default outline-none">
        <Dialog.Title className="sr-only">{t('header.openMenu')}</Dialog.Title>
        <div className="flex h-(--ui-header-height) shrink-0 items-center justify-between px-6">
          <Logo onClick={() => setOpen(false)}/>
          <div className="flex items-center gap-0.5">
            {actions}
            <Dialog.Close aria-label={t('header.closeMenu')} className="icon-button -me-2.5"><X size={20}/></Dialog.Close>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto overscroll-contain p-4" onClick={e => { if ((e.target as HTMLElement).closest('a')) setOpen(false) }}>
          <MobileItems items={menu}/>
        </nav>
      </Dialog.Popup>
    </Dialog.Portal>
  </Dialog.Root>
}
