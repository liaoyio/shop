import { canAddToCart } from '@shopify/hydrogen'
import { LoaderCircle } from 'lucide-react'
import { useCartDrawer } from '@/hooks/cart'
import { ProductProvider, useProductForm } from '@/hooks/product'
import { useShop } from '@/hooks/shop'
import type { CardProduct, FormProduct } from '@/types/product'
import { Choose } from './Choose'
import { QuickButton } from './QuickButton'

function Add({ product }: { product: FormProduct }) {
  const { t } = useShop()
  const { show } = useCartDrawer()
  const { formProps, register, pending, options } = useProductForm()
  const addable = canAddToCart(product, options)
  const label = t(addable ? 'product.add' : 'product.unavailable')
  return (
    <form {...formProps({ beforeSubmit: () => show() })}>
      <input type="hidden" {...register('merchandiseId', {})} />
      <QuickButton {...register('addToCart', {})} disabled={!addable || pending} aria-label={`${label}: ${product.title}`}>
        {pending && <LoaderCircle size={20} className="animate-spin" />}{label}
      </QuickButton>
    </form>
  )
}

export function QuickAdd({ product }: { product: CardProduct }) {
  if (product.options.some(option => option.optionValues.length > 1)) return <Choose product={product} />
  const formProduct = {
    ...product,
    selectedOrFirstAvailableVariant: product.selectedOrFirstAvailableVariant ?? null,
    adjacentVariants: []
  }
  return <ProductProvider product={formProduct}><Add product={formProduct} /></ProductProvider>
}
