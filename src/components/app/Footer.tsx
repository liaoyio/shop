import { Menu } from '@base-ui/react/menu'
import { cn } from 'cn'
import { Check, ChevronDown } from 'lucide-react'
import { useShop } from '@/hooks/shop'
import { shopName } from '@/lib/config'
import type { LayoutData } from '@/loaders/layout'
import { LocaleSelect } from './LocaleSelect'
import { MenuLink } from './MenuLink'

const examples = 'https://tanstack.com/start/latest/docs/framework/react/examples/'
const source = 'https://github.com/liaoyio/shop'
const templates = [
  ['Basic','basic'], ['React Query','basic-react-query'], ['Clerk','clerk-basic'], ['Basic Auth','basic-auth'],
  ['Supabase','supabase-basic'], ['Convex Trellaux','convex-trellaux'], ['Trellaux','trellaux'],
  ['WorkOS','workos'], ['Static','basic-static'], ['Cloudflare','basic-cloudflare']
]

function TemplateMenu() {
  const { t, path } = useShop()
  return <Menu.Root modal={false}>
    <Menu.Trigger className={cn(
      'group -mb-1.5 flex h-6 items-center gap-1 rounded-full ps-2.5 pe-2',
      'bg-secondary/15 text-xs font-semibold text-secondary hover:bg-secondary/20'
    )}>
      Shop<ChevronDown className="transition-transform group-data-popup-open:rotate-180" size={14}/>
    </Menu.Trigger>
    <Menu.Portal><Menu.Positioner align="start" sideOffset={6} className="z-90">
      <Menu.Popup className={cn(
        'max-h-(--available-height) w-46 overflow-auto rounded-lg bg-neutral-900',
        'p-1 text-sm text-white shadow-lg ring ring-white/10'
      )}>
        <Menu.Group><Menu.GroupLabel className="block px-2 py-1 text-xs font-medium text-neutral-400">{t('footer.links.templates')}</Menu.GroupLabel>
          {templates.map(([label,slug]) => <Menu.LinkItem key={slug} href={examples + 'start-' + slug} target="_blank" rel="noopener" className="block rounded px-2 py-1 data-highlighted:bg-white/10">{label}</Menu.LinkItem>)}
          <Menu.LinkItem href={path('/')} className={cn(
            'flex items-center justify-between rounded px-2 py-1',
            'text-secondary data-highlighted:bg-white/10'
          )}>Shop <Check size={14}/></Menu.LinkItem>
        </Menu.Group>
      </Menu.Popup>
    </Menu.Positioner></Menu.Portal>
  </Menu.Root>
}

export function Footer({ layout }: { layout: LayoutData }) {
  const { t } = useShop()
  const columns = [
    { label: t('footer.shop'), links: [
      { label: t('footer.links.allProducts'), to: '/collections/all' },
      { label: t('footer.links.blogs'), to: '/blogs' },
      { label: t('footer.links.search'), to: '/search' }
    ] },
    { label: t('footer.resources'), links: [
      { label: t('footer.links.github'), to: source }, { label: 'TanStack Start', to: 'https://tanstack.com/start' },
      { label: 'Shopify Hydrogen', to: 'https://shopify.dev/docs/storefronts/hydrogen' },
      { label: t('footer.links.templates'), to: examples + 'start-basic' }
    ] },
    { label: t('footer.policies'), links: layout.footer }
  ]
  return <footer className="bg-inverted pt-20 text-dimmed [--ui-primary:white]">
    <div className={cn(
      'shop-container lg:grid lg:gap-12',
      'lg:grid-cols-[minmax(0,6fr)_repeat(3,minmax(0,2fr))]'
    )}>
      <div className="mb-12 lg:mb-0">
        <h2 className="sr-only">{shopName}</h2>
        <div className="flex items-center gap-2">
          <a href="https://tanstack.com/start" target="_blank" rel="noopener" className="-ms-1 p-1"><img alt="TanStack Start" className="h-6 w-auto" src="/tanstack-white.svg"/></a>
          <TemplateMenu/>
        </div>
        <p className="mt-4 max-w-85 text-sm/[1.6]">{t('footer.description')}</p>
      </div>
      <div className="grid grid-cols-2 gap-12 lg:contents">
        {columns.map((col,index) => <div key={col.label}>
          <h3 className="font-sans text-sm font-medium text-inverted">{col.label}</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            {col.links.map(({label,to}) => <li key={to}>{index === 1 ? <a href={to} target="_blank" rel="noopener" className="hover:text-white">{label}</a> :
              <MenuLink to={to} className="hover:text-white">{label}</MenuLink>}</li>)}
            {index === 2 && <li><button className="hover:text-white" onClick={() => (window as any).privacyBanner?.showPreferences()}>{t('footer.cookies')}</button></li>}
          </ul>
        </div>)}
      </div>
    </div>
    <div className={cn(
      'shop-container relative mt-16 flex flex-wrap items-center justify-between',
      'gap-4 py-6 text-[13px]',
      'before:absolute before:inset-x-6 before:top-0 before:h-px before:bg-white/12'
    )}>
      <p>{t('footer.builtWith')} <a href="https://tanstack.com/start" target="_blank" rel="noopener" className="hover:text-white">TanStack Start</a>. {t('footer.message')}</p>
      <div className="flex items-center gap-1"><LocaleSelect countries={layout.countries} footer/>
        <a href={source} target="_blank" rel="noopener" aria-label={t('footer.source')} className={cn(
          'inline-flex size-9 items-center justify-center rounded',
          'text-white/80 hover:bg-white/10'
        )}>
          <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><path d="M8 0a8 8 0 0 0-2.53 15.59c.4.074.55-.173.55-.385 0-.19-.008-.82-.012-1.49-2.01.37-2.53-.492-2.69-.945-.09-.232-.48-.946-.82-1.136-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.42 7.42 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8 8 0 0 0 8 0Z"/></svg>
        </a>
      </div>
    </div>
  </footer>
}
