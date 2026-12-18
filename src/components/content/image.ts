import { getSrcSet } from '@unpic/core/base'
import type { NodeTransform } from 'comark'
import { responsiveImage } from '@/components/product/Image'

// 保留编辑器已有的选图规则和尺寸，仅补齐普通 Shopify 图片的候选资源。
export const contentImage: NodeTransform = ({ tag, props, parent }) => {
  if (tag !== 'img' || parent?.[0] === 'picture' || props.srcset || props.srcSet || typeof props.src !== 'string') return
  const sizes = typeof props.sizes === 'string' ? props.sizes : 'auto, min(680px, 100vw - 48px)'
  const source = responsiveImage({ url: props.src }, sizes, 2040)
  if (!source) return
  return { props: { loading: 'lazy', decoding: 'async', ...props, sizes, srcSet: getSrcSet(source) } }
}
