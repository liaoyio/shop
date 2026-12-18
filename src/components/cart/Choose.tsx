import { Dialog } from '@base-ui/react/dialog'
import type { SelectedOption } from '@shopify/hydrogen'
import { Link, useRouter } from '@tanstack/react-router'
import { cn } from 'cn'
import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { PRODUCT_FORM_QUERY } from '@/graphql/product'
import { Configurator } from '@/components/product/Configurator'
import { Gallery, placeholderFor } from '@/components/product/Gallery'
import { useCartDrawer } from '@/hooks/cart'
import { ProductProvider } from '@/hooks/product'
import { useShop } from '@/hooks/shop'
import { storefront } from '@/lib/shopify/storefront'
import type { CardProduct, ConfigurableProduct } from '@/types/product'
import { QuickButton } from './QuickButton'

function Placeholder({ className }: { className: string }) {
  return <div className={cn('animate-pulse rounded-md bg-elevated', className)} />
}

function Skeleton({ product }: { product: CardProduct }) {
  const { t } = useShop()
  const image = product.images.edges[0]?.node
  const placeholder = placeholderFor(product.handle, image?.url)
  const aspectRatio = image?.width && image.height ? `${image.width} / ${image.height}` : '1'
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_400px]" aria-busy>
      <div className="h-48 bg-elevated sm:h-105 lg:h-auto lg:min-h-140"
        style={placeholder ? { background: `var(--ui-bg-elevated) url(${JSON.stringify(placeholder)}) center / contain no-repeat` } : undefined}>
        <div className="hidden lg:block" style={{ aspectRatio }} />
      </div>
      <div className="flex flex-col">
        <div className="flex-1 px-10 pt-8 pb-6">
          <p className="text-center text-3xl font-medium text-highlighted">{product.title}</p>
          <Placeholder className="mx-auto mt-2 h-lh w-28 text-[15px]" />
          <div className="mt-8 flex flex-col gap-7">
            {product.options.map(({ name, optionValues }) => {
              const images = optionValues.map(value => value.variant?.image?.id)
              const swatch = images.length > 1 && images.every(Boolean) && new Set(images).size === images.length
              const short = optionValues.every(value => value.name.length <= 8)
              return (
                <div key={name}>
                  <p className="mb-3.5 text-center text-xl font-medium">{name}</p>
                  <div className={cn(
                    swatch ? 'flex flex-wrap justify-center gap-3'
                      : short ? 'grid grid-cols-4 gap-2.5' : 'flex flex-col gap-2.5'
                  )}>
                    {optionValues.map(value => (
                      <Placeholder key={value.name} className={swatch ? 'size-10 rounded-full' : 'h-12'} />
                    ))}
                  </div>
                  {swatch && <Placeholder className="mx-auto mt-3.5 h-lh w-12 text-sm" />}
                </div>
              )
            })}
          </div>
          <Placeholder className="mx-auto mt-4 h-lh w-16 text-[13px]" />
        </div>
        <div className="border-t border-default px-10 pt-4 pb-6">
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <Placeholder className="h-5 w-40" />
            <Placeholder className="h-lh w-20 text-xl" />
          </div>
          <div className="flex items-center gap-2">
            <Placeholder className="h-9 w-26 shrink-0" />
            <Placeholder className="h-11 flex-1" />
          </div>
          <p className="mt-2.5 text-center text-xs text-muted">{t('cart.taxes')}</p>
        </div>
      </div>
    </div>
  )
}

export function Choose({ product }: { product: CardProduct }) {
  const { t, locale } = useShop()
  const { setChoosing, open: cartOpen } = useCartDrawer()
  const [open, setOpen] = useState(false)
  const [data, setData] = useState<ConfigurableProduct>()
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(false)
  const request = useRef(0)
  const trigger = useRef<HTMLButtonElement>(null)
  const router = useRouter()

  async function load(selectedOptions: SelectedOption[] = []) {
    const id = ++request.current
    setLoading(true)
    setFailed(false)
    try {
      const { data } = await storefront.query(PRODUCT_FORM_QUERY, {
        locale, cache: 'long', variables: { handle: product.handle, selectedOptions }
      })
      if (id !== request.current) return
      if (!data?.product) throw new Error(t('error.product'))
      setData(data.product)
    } catch {
      if (id === request.current) setFailed(true)
    } finally {
      if (id === request.current) setLoading(false)
    }
  }
  const prefetch = () => { if ((!data || failed) && !loading) void load() }
  useEffect(() => {
    if (!open) return
    setChoosing(true)
    const unsubscribe = router.subscribe('onResolved', () => setOpen(false))
    return () => {
      unsubscribe()
      setChoosing(false)
    }
  }, [open, router, setChoosing])

  return (
    <Dialog.Root open={open} onOpenChange={value => { if (value) prefetch(); setOpen(value) }}>
      <Dialog.Trigger ref={trigger} render={<QuickButton />} onPointerEnter={prefetch} onFocus={prefetch}
        aria-label={`${t('product.choose')}: ${product.title}`}>{t('product.choose')}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className={cn(
          'fixed inset-0 z-50 bg-inverted/42 transition-opacity duration-200',
          'data-starting-style:opacity-0 data-ending-style:opacity-0'
        )} />
        <Dialog.Popup finalFocus={() => cartOpen ? false : trigger.current}
          className={cn(
            'fixed top-1/2 left-1/2 z-50 flex -translate-1/2 flex-col overflow-hidden',
            'max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-5xl',
            'rounded-lg bg-default text-start shadow-lg ring ring-default',
            'transition duration-200 outline-none sm:max-h-[calc(100dvh-4rem)]',
            'data-starting-style:scale-95 data-starting-style:opacity-0',
            'data-ending-style:scale-95 data-ending-style:opacity-0'
          )}>
          <Dialog.Title className="sr-only">{t('product.options.title')}</Dialog.Title>
          <Dialog.Description className="sr-only">{t('product.options.description')}</Dialog.Description>
          <Dialog.Close aria-label={t('close')} className={cn(
            'absolute end-4 top-4 z-20 inline-flex size-10 items-center justify-center',
            'rounded-md bg-default/72 text-highlighted backdrop-blur-sm hover:bg-default/92'
          )}>
            <X size={20} />
          </Dialog.Close>
          <div className="flex-1 overflow-y-auto">
            {failed ? (
              <div role="alert" className="px-10 py-16 text-center">
                <p>{t('error.product')}</p>
                <Link to="/{-$locale}/products/$handle" params={{ handle: product.handle }} className="mt-3 inline-block underline">{t('product.view')}</Link>
              </div>
            ) : data ? (
              <ProductProvider product={data} onSelect={result => void load(result.selectedOptions)}>
                <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_400px]">
                  <Gallery product={data} sizes="(min-width: 1024px) 624px, (min-width: 640px) 420px, 192px"
                    className="h-48 sm:h-105 lg:h-auto lg:min-h-140" />
                  <Configurator product={data} compact loading={loading} returnFocus={trigger.current} onSubmit={() => setOpen(false)} />
                </div>
              </ProductProvider>
            ) : <Skeleton product={product} />}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
