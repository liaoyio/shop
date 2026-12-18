import { useEffect, useRef, useState } from 'react'
import { useProduct } from '@/hooks/product'
import { mediaImage, variantMedia } from '@/lib/product'
import type { ConfigurableProduct } from '@/types/product'
import { PRODUCT_IMAGE_SIZES, warmImage } from './Image'
import { Carousel } from './Carousel'

// 只由浏览器中的点击事件写入，复用商品卡已解码的照片。
let opened: { handle: string, url?: string, src?: string } | undefined
export function rememberImage(handle: string, root: HTMLElement, url?: string) {
  const image = root.querySelector('img')
  opened = { handle, url, src: image?.complete && image.naturalWidth ? image.currentSrc : undefined }
}

export function placeholderFor(handle: string, url?: string) {
  if (opened?.handle === handle && opened.url?.split('?')[0] === url?.split('?')[0]) return opened.src
}

export function Gallery({ product, sizes = PRODUCT_IMAGE_SIZES, lightbox = false, className }: {
  product: ConfigurableProduct, sizes?: string, lightbox?: boolean, className?: string
}) {
  const { options, selectedVariant } = useProduct()
  const [previous, setPrevious] = useState(selectedVariant?.image?.url)
  const variantUrl = selectedVariant ? selectedVariant.image?.url : previous
  const [idle, setIdle] = useState(false)
  const warmed = useRef(new Set<string>())
  const items = product.media.edges.map(({ node }) => node)
  const variants = new Set(options.flatMap(option => option.values.flatMap(value => value.variant?.image?.url ?? [])))
  if (variantUrl) variants.add(variantUrl)
  const media = variantMedia(items, variantUrl, variants)
  const lead = media[0]

  useEffect(() => {
    if (selectedVariant) setPrevious(selectedVariant.image?.url)
  }, [selectedVariant])

  useEffect(() => {
    const ready = () => setIdle(true)
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(ready, { timeout: 2000 })
      return () => window.cancelIdleCallback(id)
    }
    const id = window.setTimeout(ready, 200)
    return () => window.clearTimeout(id)
  }, [])

  useEffect(() => {
    if (!idle) return
    for (const item of items) {
      if (item.__typename !== 'MediaImage' || !item.image || media.includes(item)) continue
      const url = item.image.url
      if (variants.has(url) && !warmed.current.has(url)) {
        warmed.current.add(url)
        warmImage(item.image, sizes)
      }
    }
  }, [idle, items, media, sizes, variants])

  return (
    <Carousel key={lead?.id} title={product.title} items={media} sizes={sizes} zoom={lightbox} idle={idle} className={className}
      placeholder={lead && placeholderFor(product.handle, mediaImage(lead)?.url)} />
  )
}
