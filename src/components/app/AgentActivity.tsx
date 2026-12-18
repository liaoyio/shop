import { useRouter } from '@tanstack/react-router'
import { LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { useEventListener } from 'ahooks'
import { cn } from 'cn'
import { minBy } from 'es-toolkit/array'
import { formatMoney } from '@shopify/hydrogen'
import { AgentDiscountedProducts } from '@/graphql/agent'
import { useShop } from '@/hooks/shop'
import { stopTools, useTool } from '@/hooks/tools'
import { discountPercentage, isDiscounted } from '@/lib/product'
import { storefront } from '@/lib/shopify/storefront'
import { resolvePath } from '@/lib/urls'
import type { Money } from '@/types/product'

type Variant = { price: Money, compareAtPrice: Money | null, availableForSale: boolean }
type Product = { title: string, handle: string, variants: { nodes: Variant[] } }

export function AgentActivity() {
  const { t, path, locale } = useShop()
  const router = useRouter()
  const [current, setCurrent] = useState<string>()
  useEventListener('shop-activity', event => setCurrent((event as CustomEvent<string | undefined>).detail))
  useTool('navigate', 'Open a storefront page by its local path.', { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] }, async (args, signal) => {
    const url = new URL(args.path, location.origin)
    const { pathname } = resolvePath(url.pathname)
    if (url.origin !== location.origin || !/^\/(?:$|collections\/|products\/|cart$|search$|policies\/|account\/(?:orders|profile|addresses)|pages\/|blogs(?:\/|$))/.test(pathname)) throw Error('Use a storefront path.')
    signal.throwIfAborted()
    await router.navigate({ href: path(pathname) + url.search + url.hash })
    return { title: document.title, path: location.pathname }
  })
  useTool('list_targets', 'List links and controls visible on the current page.', {}, () =>
    [...document.querySelectorAll<HTMLElement>('main a,main button,header a,header button')].filter(el => el.offsetWidth && el.offsetHeight).slice(0,80).map(el => ({
      label: el.getAttribute('aria-label') || el.innerText.trim().slice(0,100), path: el.getAttribute('href')
    })))
  useTool('list_discounts', 'List products on sale with original and discounted prices.', {}, async () => {
    const { data } = await storefront.query(AgentDiscountedProducts, { locale, cache: 'short' })
    const money = (value: Money) => formatMoney(value, { locale }).toString()
    const products = data.products.nodes.flatMap(({ title, handle, variants }: Product) => {
      const sale = variants.nodes.filter(v => isDiscounted(v.price, v.compareAtPrice))
      const best = minBy(sale, v => Number(v.price.amount))
      if (!best?.compareAtPrice) return []
      const discount = Math.max(...sale.map(v => discountPercentage(v.price, v.compareAtPrice)))
      return [{
        title, path: path('/products/' + handle),
        price: (sale.length > 1 ? 'from ' : '') + money(best.price),
        compareAtPrice: money(best.compareAtPrice),
        discount: (sale.length > 1 ? 'up to ' : '') + discount + '%',
        variantsOnSale: sale.length + ' of ' + variants.nodes.length,
        available: sale.some(v => v.availableForSale)
      }]
    })
    return { total:products.length, products:products.slice(0,30) }
  })
  if (!current) return null
  return <div role="status" className={cn(
    'fixed inset-x-0 top-18 z-100 mx-auto flex h-11 w-fit items-center gap-2.5',
    'rounded-full bg-default ps-4 pe-1.5 text-sm font-medium',
    'shadow-lg ring ring-default'
  )}>
    <LoaderCircle className="animate-spin motion-reduce:animate-none" size={16}/>{t('agent.tools.' + current)}
    <button className="shop-button h-8 rounded-full px-3.5 text-sm" onClick={stopTools}>{t('agent.stop')}</button>
  </div>
}
