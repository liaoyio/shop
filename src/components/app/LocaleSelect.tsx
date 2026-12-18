import { Drawer } from '@base-ui/react/drawer'
import { cn } from 'cn'
import { Globe } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { useCart } from '@/hooks/cart'
import { useShop } from '@/hooks/shop'
import { useTool } from '@/hooks/tools'
import { markets } from '@/lib/config'
import { marketPath } from '@/lib/urls'
import type { Country } from '@/loaders/layout'
import { updateCartCountry } from '@/lib/shopify/functions'

const LocaleSelectField = lazy(() => import('./LocaleSelectFields'))

export function LocaleSelect({ countries, footer }: { countries: Country[], footer?: boolean }) {
  const { locale, country, language, t, search, pathname } = useShop()
  const [field, setField] = useState<'country'|'language'>()
  const [open, setOpen] = useState(false)
  const [height, setHeight] = useState<number>()
  const id = useCart(state => state.data.id)
  const localNames = new Intl.DisplayNames([locale], { type: 'region' })
  const available = countries.map(c => ({
    ...c, name: c.name || localNames.of(c.isoCode) || c.isoCode,
    locale: markets.find(m => m.language === language && m.country === c.isoCode)?.code
  })).filter(c => c.locale).sort((a,b) => a.name.localeCompare(b.name, locale))
  const current = available.find(c => c.isoCode === country)
  const languages = markets.filter(m => m.country === country)
  async function change(code: string) {
    const next = markets.find(m => m.code === code)
    if (!next || code === locale) return
    setOpen(false)
    document.cookie = 'market=' + code + '; Path=/; Max-Age=31536000; SameSite=Lax'
    if (id) await updateCartCountry({ data: { locale: code, countryCode: next.country } }).catch(() => undefined)
    location.assign(marketPath(code, pathname, search, location.hash))
  }

  useTool('set_market', 'Change the country and language of the store, which sets the currency of prices.', {
    type: 'object', properties: { country: { type: 'string' }, language: { type: 'string' } }
  }, (args, signal) => {
    const match = (query: string, names: (string | undefined)[]) => names.some(n => n?.toLowerCase() === query.trim().toLowerCase())
    const region = new Intl.DisplayNames('en', { type: 'region' })
    const lang = new Intl.DisplayNames('en', { type: 'language' })
    const market = markets.find(m => match(args.country || country, [m.country, region.of(m.country), localNames.of(m.country)]) &&
      match(args.language || language, [m.language, m.name, lang.of(m.language)]))
    if (!market) throw Error('Supported markets: ' + markets.map(m => m.code).join(', '))
    if (market.code === locale) return 'Already using ' + locale
    setTimeout(() => { if (!signal.aborted) void change(market.code) }, 250)
    return 'Switching to ' + market.code + '. Wait for the page to reload.'
  }, !footer)

  useEffect(() => {
    if (!open) return
    const measure = () => setHeight(document.querySelector('footer')?.offsetHeight)
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [open])
  return <Drawer.Root open={open} onOpenChange={(value, event) => {
    if (event.reason === 'escape-key' && field) {
      event.cancel()
      setField(undefined)
      return
    }
    if (!value) setField(undefined)
    setOpen(value)
  }}>
    <Drawer.Trigger aria-label={t('localization.title')} className={footer ? cn(
      'inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm',
      'text-white/80 hover:bg-white/10 max-sm:-ms-3'
    ) : 'icon-button max-sm:hidden'}>
      <Globe size={footer ? 16 : 20}/>{footer && (current ? current.name + ' · ' + current.currency.isoCode : t('localization.title'))}
    </Drawer.Trigger>
    <Drawer.Portal>
      <Drawer.Backdrop className="fixed inset-0 z-80 bg-black/40"/>
      <Drawer.Viewport className="fixed inset-0 z-90 flex items-end">
      <Drawer.Popup style={{ height }} className={cn(
        'max-h-[90dvh] min-h-72 w-full overflow-auto rounded-t-lg bg-default',
        'translate-y-(--drawer-swipe-movement-y) transition-[translate] duration-300',
        'data-starting-style:translate-y-full data-ending-style:translate-y-full',
        'data-swiping:transition-none'
      )}>
        <div className="shop-container relative pt-15 pb-12">
          <Drawer.Close aria-label={t('close')} className="absolute top-4 left-1/2 h-1.5 w-12 -translate-x-1/2 rounded-full bg-neutral-100"/>
          <Drawer.Title className="font-heading text-xl font-medium">{t('localization.title')}</Drawer.Title>
          <Drawer.Description className="mt-1 text-[15px] text-muted">{t('localization.description')}</Drawer.Description>
          <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:max-w-200">
            <Suspense>
              <LocaleSelectField open={field === 'country'} onOpenChange={value => setField(value ? 'country' : undefined)}
                label={t('localization.country')} items={available.map(c => ({
                code: c.locale!, name: c.name, currency: c.currency.isoCode + ' ' + c.currency.symbol,
                flag: String.fromCodePoint(...[...c.isoCode].map(ch => 0x1f1a5 + ch.charCodeAt(0)))
              }))} change={change}/>
              <LocaleSelectField open={field === 'language'} onOpenChange={value => setField(value ? 'language' : undefined)}
                label={t('localization.language')} items={languages} change={change}/>
            </Suspense>
          </div>
        </div>
      </Drawer.Popup>
      </Drawer.Viewport>
    </Drawer.Portal>
  </Drawer.Root>
}
