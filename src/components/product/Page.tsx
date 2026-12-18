import { Accordion } from '@base-ui/react/accordion'
import { AnalyticsEvent, type ProductPayload } from '@shopify/hydrogen'
import { Link, useNavigate, useRouter, useRouterState } from '@tanstack/react-router'
import { cn } from 'cn'
import { ChevronDown, Slash } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ProductProvider } from '@/hooks/product'
import { useAssistantOpen, useShop } from '@/hooks/shop'
import { productTrail, selectionSearch } from '@/lib/product'
import { parseSearch } from '@/lib/urls'
import type { loadProduct } from '@/loaders/product'
import type { PageProduct } from '@/types/product'
import { ProductCard } from './Card'
import { Configurator } from './Configurator'
import { Gallery } from './Gallery'
import { PRODUCT_RECOMMENDATION_IMAGE_SIZES } from './Image'

function Info({ title, children }: { title: string, children: ReactNode }) {
  return (
    <Accordion.Item className="border-b border-default last:border-b-0">
      <Accordion.Header className="flex">
        <Accordion.Trigger className={cn(
          'group flex min-w-0 flex-1 items-center gap-1.5 rounded-md py-5',
          'text-start text-[15px] font-medium outline-primary/25 focus-visible:outline-3'
        )}>
          {title}
          <ChevronDown size={16} className={cn(
            'ms-auto shrink-0 text-muted transition-transform duration-200 ease-out',
            'group-data-panel-open:rotate-180 motion-reduce:transition-none'
          )} />
        </Accordion.Trigger>
      </Accordion.Header>
      <Accordion.Panel keepMounted className={cn(
        'h-(--accordion-panel-height) overflow-hidden transition-[height]',
        'duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0'
      )}>
        {children}
      </Accordion.Panel>
    </Accordion.Item>
  )
}

function Details({ product }: { product: PageProduct }) {
  const { t } = useShop()
  const details = [
    { label: t('product.vendor'), value: product.vendor },
    { label: t('product.type'), value: product.productType }
  ].filter(item => item.value)
  if (!product.description && !details.length) return null
  return (
    <Accordion.Root multiple className={cn(
      'mx-auto w-full max-w-170 border-y border-default px-6',
      'lg:col-start-1 lg:row-start-2 lg:mt-16 lg:px-0'
    )}>
      {product.description && (
        <Info title={t('product.description')}>
          <p className="pb-6 text-[15px]/[1.7] text-pretty text-toned">{product.description}</p>
        </Info>
      )}
      {!!details.length && (
        <Info title={t('product.details')}>
          <dl className="divide-y divide-default pb-6 text-sm">
            {details.map(({ label, value }) => (
              <div key={label} className="flex justify-between gap-4 py-3 first:pt-0">
                <dt className="text-muted">{label}</dt>
                <dd className="text-end">{value}</dd>
              </div>
            ))}
          </dl>
        </Info>
      )}
    </Accordion.Root>
  )
}

function Trail({ product }: { product: PageProduct }) {
  const shop = useShop()
  const assistantOpen = useAssistantOpen()
  const router = useRouter()
  const [back, setBack] = useState<string>()
  const trail = productTrail(product, shop, back)
  const listing = trail.at(-2)?.to ?? '/collections/all'

  useEffect(() => {
    const state = router.history.location.state
    setBack(state.productReferrer)
  }, [product.handle, router])

  useEffect(() => {
    // 在浮层处理 Escape 并卸载之前先检查，避免按一次 Escape 同时关闭浮层并离开详情页。
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.repeat || event.defaultPrevented || event.isComposing) return
      if ((event.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable="true"]')) return
      if (assistantOpen || document.querySelector('[role="dialog"]:not([data-closed]), [role="menu"]:not([data-closed]), #shop-menu, [aria-haspopup][aria-expanded="true"]')) return
      event.preventDefault()
      if (back?.split(/[?#]/)[0] === listing && router.history.canGoBack()) router.history.back()
      else void router.navigate({ to: shop.path(listing) })
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [router, listing, back, assistantOpen, shop.path])

  return (
    <nav aria-label="Breadcrumb" className={cn(
      'relative flex h-14 min-w-0 items-center px-6',
      'lg:z-10 lg:col-start-1 lg:row-start-1 lg:self-start'
    )}>
      <ol className="flex min-w-0 items-center gap-1.5">
        {trail.map(({ label, to }, i) => (
          <li key={to ?? product.id} className="flex min-w-0 items-center gap-1.5 text-[13px]">
            {i > 0 && <Slash size={12} className="shrink-0 text-muted" />}
            {to ? <Link to={shop.path(to)} className="truncate rounded-md text-muted hover:text-highlighted lg:text-default">{label}</Link>
              : <span className="truncate text-highlighted lg:text-default" aria-current="page">{label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  )
}

function ProductAnalytics({ product }: { product: PageProduct }) {
  const last = useRef<string>(undefined)
  useEffect(() => {
    const variant = product.selectedOrFirstAvailableVariant
    if (!variant || last.current === variant.id) return
    window.Shopify?.analytics?.publish(AnalyticsEvent.PRODUCT_VIEWED, {
      products: [{ id: product.id, title: product.title, vendor: product.vendor, price: variant.price as ProductPayload['price'], variantId: variant.id, variantTitle: variant.title, quantity: 1 }]
    })
    last.current = variant.id
  }, [product])
  return null
}

export function ProductPage({ data }: { data: Awaited<ReturnType<typeof loadProduct>> }) {
  const { product, complementary, recommendations } = data
  const { search, t } = useShop()
  const navigate = useNavigate()
  const loading = useRouterState({ select: state => state.isLoading })

  return (
    <ProductProvider key={product.id} product={product} onSelect={result => {
      const handle = result.selectedVariant?.product?.handle ?? product.handle
      const params = selectionSearch(result.selectedOptions, product.options.map(item => item.name), search)
      void navigate({
        to: '/{-$locale}/products/$handle', params: { handle }, search: parseSearch(params.toString()),
        replace: true, state: true, resetScroll: false
      })
    }}>
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_460px] lg:grid-rows-[auto_auto_1fr]">
        <Trail product={product} />
        <Gallery product={product} lightbox className={cn(
          'h-105 sm:h-140 lg:col-start-1 lg:row-start-1',
          'lg:h-[calc(100vh-var(--ui-header-height))] lg:min-h-160'
        )} />
        <aside aria-label={t('product.configure', { title: product.title })} className="lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:border-l lg:border-default">
          <div className={cn(
            'lg:sticky lg:top-(--ui-header-height) lg:overflow-y-auto lg:overscroll-y-none',
            'lg:max-h-[calc(100vh-var(--ui-header-height))]'
          )}>
            <Configurator product={product} complementary={complementary} loading={loading} />
          </div>
        </aside>
        <Details product={product} />
        {!!recommendations.length && (
          <section aria-labelledby="product-recommendations" className="px-6 py-16 lg:col-start-1 lg:row-start-3 lg:pb-24">
            <h2 id="product-recommendations" className="mb-10 text-center text-4xl font-medium">{t('product.recommendations')}</h2>
            <div className="grid grid-cols-2 gap-x-5 gap-y-12 xl:grid-cols-3">
              {recommendations.slice(0, 6).map(item => <ProductCard key={item.id} product={item} sizes={PRODUCT_RECOMMENDATION_IMAGE_SIZES} />)}
            </div>
          </section>
        )}
      </div>
      <ProductAnalytics product={product} />
    </ProductProvider>
  )
}
