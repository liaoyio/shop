import { getSrcSet } from '@unpic/core/base'
import { Image, Source } from '@unpic/react/base'
import { transform } from 'unpic/providers/shopify'
import type { ImageData } from '@/types/product'
import type { ImageProps } from './types'

export const PRODUCT_IMAGE_SIZES = '(min-width: 1024px) calc(100vw - 460px), 100vw'
export const PRODUCT_CARD_IMAGE_SIZES = '(min-width: 1024px) min(333px, 25vw - 27px), calc(50vw - 34px)'
export const PRODUCT_RECOMMENDATION_IMAGE_SIZES = '(min-width: 1280px) calc((100vw - 548px) / 3), (min-width: 1024px) calc(50vw - 264px), calc(50vw - 34px)'

const widths = [160, 192, 240, 288, 336, 384, 448, 496, 560, 640, 750, 864, 1024, 1200, 1344, 1440, 1668, 1920, 2400, 3072]
const shopify = /^https?:\/\/(?:cdn\.shopify\.com\/|[\w-]+\.myshopify\.com\/cdn\/shop\/)/i

function shopifyUrl(url: string) {
  const src = url.startsWith('//') ? 'https:' + url : url
  if (shopify.test(src) && !/\.svg(?:[?#]|$)/i.test(src)) return src
}

export function videoPoster(image?: ImageData | null) {
  const src = image?.url && shopifyUrl(image.url)
  return src ? transform(src, { width: Math.min(image?.width || 1920, 1920) }) : image?.url
}

// 预加载、变体预热和实际渲染共用同一组候选宽度，避免浏览器重复下载。
export function responsiveImage(image: ImageData, sizes: string, limit = 3840) {
  const src = shopifyUrl(image.url)
  if (!src) return
  const max = Math.min(image.width || limit, limit)
  return {
    src, sizes, layout: 'fullWidth' as const, transformer: transform,
    breakpoints: [...widths.filter(width => width < max), max]
  }
}

export function ShopImage({ image, alt = image?.altText ?? '', sizes, width, height, crop, portrait, maxWidth, ...props }: ImageProps) {
  if (!image?.url) return null
  const source = responsiveImage(image, sizes || '100vw', maxWidth)
  if (!source) return <img src={image.url} alt={alt} width={width ?? image.width ?? undefined}
    height={height ?? image.height ?? undefined} {...props} />

  const priority = props.fetchPriority === 'high'
  if (width && height) return <Image src={source.src} transformer={transform} layout="fixed" unstyled
    width={width} height={height} sizes={sizes} operations={{ crop }} priority={priority} alt={alt} {...props} />

  const photo = <Image {...source} unstyled priority={priority} alt={alt} {...props} />
  const mobile = portrait && responsiveImage(portrait.image, portrait.sizes)
  if (!mobile) return photo

  // React 会自动预加载独立首图。picture 需要按方向分别声明，避免竖屏也下载横图。
  const media = '(orientation: portrait)'
  return <>
    {priority && <link rel="preload" as="image" media={media} imageSrcSet={getSrcSet(mobile)} imageSizes={mobile.sizes} fetchPriority="high" />}
    {priority && <link rel="preload" as="image" media="(orientation: landscape)" imageSrcSet={getSrcSet(source)} imageSizes={source.sizes} fetchPriority="high" />}
    <picture>
      <Source {...mobile} media={media} />
      {photo}
    </picture>
  </>
}

export function warmImage(image: ImageData, sizes: string) {
  const source = responsiveImage(image, sizes)
  if (!source) return
  const element = new window.Image()
  element.fetchPriority = 'low'
  element.sizes = sizes
  element.srcset = getSrcSet(source)
  element.src = source.src
}
