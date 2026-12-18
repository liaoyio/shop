import type { CartGetData } from '@shopify/hydrogen'
import type { ReactNode } from 'react'
import { CartProvider, type CartData } from '@/hooks/cart'
import { CartDrawer } from './Modal'

export function CartRoot({ children, initialData }: { children: ReactNode, initialData?: CartGetData | null }) {
  return (
    <CartProvider initialData={(initialData ?? undefined) as CartGetData<CartData> | undefined}>
      <CartDrawer>{children}</CartDrawer>
    </CartProvider>
  )
}
