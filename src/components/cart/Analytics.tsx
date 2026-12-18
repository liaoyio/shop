import { AnalyticsEvent } from '@shopify/hydrogen'
import { useCartAnalytics } from '@shopify/hydrogen/react'
import { useEffect, useRef } from 'react'
import { useCart } from '@/hooks/cart'

export function CartAnalytics() {
  useCartAnalytics()
  return null
}

export function CartView() {
  const { data, pending, loading, revalidating } = useCart(state => state)
  const sent = useRef(false)
  useEffect(() => {
    const analytics = window.Shopify?.analytics
    const cost = pending.cost ?? (pending.lines.size > 0 || pending.discountCodes.size > 0)
    if (!analytics || sent.current || loading || revalidating || cost || pending.note || pending.attributes) return
    sent.current = true
    const nodes = data.lines.nodes.flatMap(({ id, quantity, cost, merchandise }) => {
      const product = merchandise?.product
      if (!merchandise || !product) return []
      return [{
        id, quantity,
        merchandise: {
          id: merchandise.id,
          title: merchandise.title ?? product.title,
          sku: typeof merchandise.sku === 'string' ? merchandise.sku : null,
          price: cost.amountPerQuantity,
          product: {
            id: typeof product.id === 'string' ? product.id : '',
            title: product.title,
            vendor: typeof product.vendor === 'string' ? product.vendor : '',
            productType: typeof product.productType === 'string' ? product.productType : undefined,
            handle: product.handle
          }
        }
      }]
    })
    analytics.publish(AnalyticsEvent.CART_VIEWED, {
      cart: data.id ? { id: data.id, updatedAt: data.updatedAt ?? new Date().toISOString(), cost: data.cost, lines: { nodes } } : null
    })
  }, [data, pending, loading, revalidating])
  return null
}
