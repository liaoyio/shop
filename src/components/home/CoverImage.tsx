import { cn } from 'cn'
import { ShopImage } from '@/components/product/Image'
import type { Feature } from '@/types/catalog'
import type { ImageData } from '@/types/product'

interface CoverImageProps {
  item: Feature
  panel?: boolean
  wide?: boolean
  first?: boolean
  active?: boolean
}

export function CoverImage({ item, panel, wide, first, active }: CoverImageProps) {
  function sizes(image: ImageData) {
    const ratio = Math.round((image.width || 1) / (image.height || 1) * 1000) / 1000
    return panel
      ? `(min-width: 768px) max(${wide ? '100vw' : '50vw'}, 820px * ${ratio}), max(100vw, 640px * ${ratio})`
      : `max(100vw, (100vh - 3.75rem) * ${ratio})`
  }
  const portrait = !panel && item.portraitImage
  return <ShopImage image={item.image} sizes={sizes(item.image)}
    portrait={portrait ? { image: portrait, sizes: sizes(portrait) } : undefined}
    loading={panel ? 'lazy' : 'eager'} fetchPriority={first ? 'high' : 'low'}
    className={cn(
      'absolute inset-0 -z-10 size-full object-cover transition-transform',
      panel ? 'duration-1200 ease-soft group-hover:scale-103' : [
        'duration-6000 ease-out motion-reduce:transition-none',
        active ? 'scale-100' : 'scale-104',
      ],
    )} />
}
