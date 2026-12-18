import { useState } from 'react'
import { mediaImage } from '@/lib/product'
import { ShopImage, videoPoster } from './Image'
import type { MediaProps } from './types'

export function ProductMedia({ item, sizes, title, placeholder, high }: MediaProps) {
  const [loaded, setLoaded] = useState(false)
  if (item.__typename === 'ExternalVideo') {
    return <iframe src={item.embedUrl} title={item.alt || title} className="size-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen loading="lazy" />
  }
  if (item.__typename === 'Video' && item.sources.length) {
    return (
      <video poster={videoPoster(item.previewImage)} className="size-full object-contain" controls playsInline>
        {item.sources.map(source => <source key={source.url} src={source.url} type={source.mimeType} />)}
      </video>
    )
  }
  const image = mediaImage(item)
  return (
    <ShopImage image={image} alt={image?.altText ?? (item.alt || title)} loading="eager" fetchPriority={high ? 'high' : 'low'}
      sizes={sizes} draggable={false} className="size-full object-contain select-none"
      style={placeholder && !loaded ? { background: `url(${JSON.stringify(placeholder)}) center / contain no-repeat` } : undefined}
      onLoad={() => setLoaded(true)} />
  )
}
