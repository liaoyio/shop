import { useEffect, useState } from 'react'
import { cn } from 'cn'
import useEmblaCarousel from 'embla-carousel-react'
import Fade from 'embla-carousel-fade'
import Autoplay from 'embla-carousel-autoplay'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Feature } from '@/types/catalog'
import { slideLabels } from '@/components/slide-labels'
import { useShop } from '@/hooks/shop'
import { CoverImage } from './CoverImage'
import { ShopLink } from './ShopLink'

export function Hero({ items }: { items: Feature[] }) {
  const { t, language } = useShop()
  const [prev, next, goTo] = slideLabels[language.toLowerCase()] ?? slideLabels.en
  const [idle, setIdle] = useState(false)
  const [selected, setSelected] = useState(0)
  const [paused, setPaused] = useState(false)
  const [reduced, setReduced] = useState(true)
  const multiple = items.length > 1
  const [ref, api] = useEmblaCarousel(
    { loop: true, duration: 40, active: multiple },
    [Fade(), Autoplay({ delay: 6000, playOnInit: false, stopOnInteraction: true })],
  )
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(preference.matches)
    update()
    preference.addEventListener('change', update)
    const done = () => setIdle(true)
    const id = window.requestIdleCallback?.(done, { timeout: 1500 }) ?? window.setTimeout(done, 250)
    return () => {
      preference.removeEventListener('change', update)
      if (window.cancelIdleCallback) window.cancelIdleCallback(id)
      else clearTimeout(id)
    }
  }, [])
  useEffect(() => {
    if (!api) return
    const sync = () => setSelected(api.selectedScrollSnap())
    sync()
    api.on('select', sync)
    return () => { api.off('select', sync) }
  }, [api])
  useEffect(() => {
    const plugin = api?.plugins().autoplay
    const sync = () => {
      if (multiple && !reduced && !paused) plugin?.play()
      else plugin?.stop()
    }
    sync()
    api?.on('reInit', sync).on('pointerUp', sync)
    return () => { api?.off('reInit', sync).off('pointerUp', sync) }
  }, [api, multiple, reduced, paused])
  const slides = items.length ? items : [undefined]
  return (
    <section aria-label={t('home.hero.label')} tabIndex={-1} aria-roledescription="carousel" className="group relative h-[calc(100svh-var(--ui-header-height))] min-h-120 bg-accented"
      onKeyDown={event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
        event.preventDefault()
        if (event.key === 'ArrowLeft') api?.scrollPrev()
        else api?.scrollNext()
      }}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={event => setPaused(event.currentTarget.contains(document.activeElement))}
      onFocus={() => setPaused(true)}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(event.currentTarget.matches(':hover')) }}>
      <div ref={ref} className="h-full overflow-hidden">
        <div className="flex h-full touch-pan-y">
          {slides.map((item, index) => {
            const first = index === 0
            const active = selected === index
            const product = !first && item?.product
            const text = first ? t('home.hero.text') : item?.tagline
            return (
              <div key={item?.id ?? 'intro'} inert={!active} className={cn(
                'relative isolate flex h-full min-w-0 shrink-0 basis-full flex-col items-center',
                'overflow-hidden px-6 pt-16 pb-26 text-center',
                'after:image-scrim after:absolute after:inset-0 after:-z-10',
              )}>
                {item && (first || idle || active) && <CoverImage item={item} first={first} active={active} />}
                <div className="flex flex-1 flex-col justify-center pb-10">
                  <h2 className={cn(
                    'text-5xl/[1.05] font-semibold tracking-[-0.02em] text-inverted',
                    'sm:text-6xl/[1.05]',
                  )}>{first ? t('home.title') : item?.title}</h2>
                  {text && <p className="mx-auto mt-4 max-w-xl text-lg font-medium text-inverted">{text}</p>}
                  {first && <a target="_blank" rel="noopener noreferrer" href="https://github.com/liaoyio/shop"
                    className={cn(
                      'mt-3 self-center rounded-md px-1 text-[15px] font-medium text-inverted',
                      'underline decoration-current/50 underline-offset-4',
                      'transition-[text-decoration-color] hover:decoration-current',
                      'outline-inverted/25 focus-visible:outline-3',
                    )}>{t('home.hero.source')}</a>}
                </div>
                <div className="flex w-full max-w-90 flex-col gap-5 md:w-auto md:max-w-none md:flex-row">
                  <ShopLink to={first ? '/collections/all' : `/collections/${item?.handle}`}>
                    {first ? t('home.hero.shop') : t('home.collection.shop', { collection: item?.title })}
                  </ShopLink>
                  {product && <ShopLink appearance="glass" to={`/products/${product.handle}`}>
                    {t(product.customizable ? 'home.hero.customize' : 'home.hero.product', { product: product.title })}
                  </ShopLink>}
                </div>
              </div>
            )
          })}
        </div>
      </div>
      {multiple && <>
        {[ChevronLeft, ChevronRight].map((Icon, index) => <button key={index} type="button" disabled={!api}
          onClick={() => index ? api?.scrollNext() : api?.scrollPrev()} aria-label={index ? next : prev}
          className={cn(
            'absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full',
            index ? 'end-6' : 'start-6',
            'bg-default/72 text-highlighted backdrop-blur-sm hover:bg-default/92',
            'opacity-0 transition-opacity duration-250 group-hover:opacity-100',
            'outline-inverted/25 focus-visible:outline-3 focus-visible:opacity-100',
            'max-md:hidden',
          )}>
          <Icon className="size-5" />
        </button>)}
        <div className="absolute inset-x-0 bottom-16 flex justify-center">
          {items.map((item, i) => <button key={item.id} disabled={!api} onClick={() => api?.scrollTo(i)} type="button"
            aria-label={goTo.replace('%', String(i + 1))} aria-current={i === selected}
            className={cn(
              'relative -my-5 h-11 w-6 transition-[width] duration-300',
              'before:absolute before:inset-x-2 before:top-1/2 before:-translate-y-1/2',
              'before:h-1 before:rounded-xs before:bg-inverted/25 before:outline-inverted/25',
              'before:transition-colors before:duration-300',
              'focus-visible:outline-none focus-visible:before:outline-3',
              'aria-[current=true]:w-10 aria-[current=true]:before:bg-inverted',
            )} />)}
        </div>
      </>}
    </section>
  )
}
