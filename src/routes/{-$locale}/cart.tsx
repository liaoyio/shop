import { createFileRoute } from '@tanstack/react-router'
import { CartPage } from '@/components/cart/Page'
import { pageHead, shopFor } from '@/lib/page'

export const Route = createFileRoute('/{-$locale}/cart')({
  loader: opts => {
    const { t } = shopFor(opts)
    return { seo: { title: t('cart.title'), description: t('cart.description') } }
  },
  head: pageHead,
  component: CartPage,
})
