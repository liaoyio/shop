import { Dialog } from '@base-ui/react/dialog'
import { cva } from 'class-variance-authority'
import { cn } from 'cn'
import type { EmblaCarouselType } from 'embla-carousel'
import Fade from 'embla-carousel-fade'
import useEmblaCarousel from 'embla-carousel-react'
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useShop } from '@/hooks/shop'
import type { Media } from '@/types/product'
import { slideLabels } from '@/components/slide-labels'
import type { CarouselProps } from './types'
import { ProductMedia } from './Media'

const galleryButton = cva(cn(
  'absolute inline-flex size-11 items-center justify-center rounded-full',
  'bg-default/72 text-highlighted backdrop-blur-sm transition-opacity duration-250',
  'outline-inverted/25 hover:bg-default/92 active:bg-default/92',
  'focus-visible:outline-3'
), {
  variants: {
    control: {
      previous: 'start-6 top-1/2 -translate-y-1/2',
      next: 'end-6 top-1/2 -translate-y-1/2',
      zoom: cn(
        'end-6 bottom-6 opacity-0 focus-visible:opacity-100',
        'lg:group-hover/gallery:opacity-100'
      ),
      close: 'end-6 top-6'
    },
    autoHide: { true: 'lg:opacity-0 lg:group-hover/gallery:opacity-100 lg:focus-visible:opacity-100' }
  }
})

function neighbors(index: number, length: number) {
  return [index, (index - 1 + length) % length, (index + 1) % length]
}

export function Carousel({
  items, sizes, title, start = 0, placeholder, fullscreen = false, zoom, idle, onSelect, className
}: CarouselProps) {
  const { t, language } = useShop()
  const [prev, next, goTo] = slideLabels[language.toLowerCase()] ?? slideLabels.en
  const root = useRef<HTMLDivElement>(null)
  const focus = useRef<HTMLElement | null>(null)
  const multiple = items.length > 1
  const [viewport, api] = useEmblaCarousel({ loop: true, startIndex: start, active: multiple }, fullscreen ? [] : [Fade()])
  const [current, setCurrent] = useState(start)
  const [loaded, setLoaded] = useState(() => new Set(fullscreen ? neighbors(start, items.length) : [start]))
  const [enlarged, setEnlarged] = useState<{ index: number, src?: string }>()
  const [open, setOpen] = useState(false)
  const images = items.filter(item => item.__typename !== 'ExternalVideo' && !(item.__typename === 'Video' && item.sources.length))
  const imageIndex = images.indexOf(items[current])
  const loadAll = () => {
    if (!fullscreen && idle && loaded.size < items.length) setLoaded(new Set(items.map((_, index) => index)))
  }

  useEffect(() => {
    if (!api || !multiple) return
    const select = (carousel: EmblaCarouselType) => {
      const index = carousel.selectedScrollSnap()
      setCurrent(index)
      setLoaded(old => new Set([...old, ...neighbors(index, items.length)]))
      onSelect?.(index)
    }
    api.on('select', select)
    return () => { api.off('select', select) }
  }, [api, items.length, multiple, onSelect])

  useEffect(() => {
    if (idle && multiple) setLoaded(old => new Set([...old, ...neighbors(start, items.length)]))
  }, [idle, start, multiple, items.length])

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || !multiple || !api) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      if ((event.key === 'ArrowLeft') === (document.dir !== 'rtl')) api.scrollPrev()
      else api.scrollNext()
    }
  }

  const enlarge = () => {
    if (!zoom || imageIndex < 0) return
    const image = (multiple ? api?.slideNodes()[current] : root.current)?.querySelector('img')
    focus.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : root.current
    setEnlarged({ index: imageIndex, src: image?.complete ? image.currentSrc : undefined })
    setOpen(true)
  }

  const media = (item: Media, index: number) => (
    <ProductMedia item={item} sizes={sizes} title={index ? `${title} (${index})` : title}
      placeholder={index === start ? placeholder : undefined} high={index === start} />
  )
  return (
    <div ref={root} className={cn(
      'group/gallery relative overflow-hidden bg-elevated outline-none',
      'after:pointer-events-none after:absolute after:inset-0 after:z-1',
      'after:-outline-offset-3 focus-visible:after:outline-3',
      zoom && '[&_img]:cursor-zoom-in',
      className
    )}
      role={multiple ? 'region' : undefined} aria-label={multiple ? title : undefined} aria-roledescription={multiple ? 'carousel' : undefined}
      tabIndex={multiple ? 0 : -1} onPointerEnter={loadAll} onTouchStart={loadAll} onFocus={loadAll}
      onClick={event => { if (event.target instanceof HTMLImageElement) enlarge() }} onKeyDown={onKeyDown}>
      {multiple ? (
        <>
          <div ref={viewport} className="size-full overflow-hidden">
            <div className="flex h-full touch-pan-y">
              {items.map((item, index) => (
                <div key={item.id} className="h-full min-w-0 shrink-0 basis-full bg-elevated" inert={index !== current}>
                  {loaded.has(index) && media(item, index)}
                </div>
              ))}
            </div>
          </div>
          <button type="button" disabled={!api} aria-label={prev} onClick={() => api?.scrollPrev()}
            className={galleryButton({ control: 'previous', autoHide: !fullscreen })}>
            <ChevronLeft size={18} />
          </button>
          <button type="button" disabled={!api} aria-label={next} onClick={() => api?.scrollNext()}
            className={galleryButton({ control: 'next', autoHide: !fullscreen })}>
            <ChevronRight size={18} />
          </button>
          <div className="absolute inset-x-0 bottom-7 flex justify-center">
            {items.map((item, i) => (
              <button key={item.id} type="button" disabled={!api} aria-label={goTo.replace('%', String(i + 1))}
                aria-current={i === current} onClick={() => api?.scrollTo(i)}
                className={cn(
                  'relative -my-5 h-11 w-6 transition-[width] duration-300',
                  'before:absolute before:inset-x-2 before:top-1/2 before:h-1',
                  'before:-translate-y-1/2 before:rounded-xs before:bg-inverted/25',
                  'before:transition-colors before:duration-300 before:outline-inverted/25',
                  'focus-visible:outline-none focus-visible:before:outline-3',
                  'aria-[current=true]:w-10 aria-[current=true]:before:bg-inverted'
                )} />
            ))}
          </div>
        </>
      ) : items[0] && media(items[0], 0)}
      {zoom && imageIndex >= 0 && (
        <button type="button" aria-label={t('product.lightbox.open')} className={galleryButton({ control: 'zoom' })} onClick={enlarge}>
          <Maximize2 size={18} />
        </button>
      )}
      {fullscreen && <Dialog.Close aria-label={t('close')} className={galleryButton({ control: 'close' })}><X size={20} /></Dialog.Close>}
      {enlarged && (
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Portal>
            <Dialog.Backdrop className="fixed inset-0 z-60 bg-inverted/42" />
            <Dialog.Popup className={cn(
              'fixed inset-0 z-60 bg-elevated transition duration-200 outline-none',
              'data-ending-style:scale-95 data-ending-style:opacity-0',
              'data-starting-style:scale-95 data-starting-style:opacity-0'
            )}
              finalFocus={() => { focus.current?.focus({ preventScroll: true }); return false }}>
              <Dialog.Title className="sr-only">{t('product.lightbox.title', { title })}</Dialog.Title>
              <Carousel fullscreen items={images} start={enlarged.index} title={title} placeholder={enlarged.src}
                sizes="100vw" className="size-full"
                onSelect={index => api?.scrollTo(items.indexOf(images[index]), true)} />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </div>
  )
}
