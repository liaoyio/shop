import { createContext, useContext } from 'react'
import type { CartDataFromHandlers, CartState, createCartServerHandlers } from '@shopify/hydrogen'
import { createCartComponents } from '@shopify/hydrogen/react'
import type { CART_FRAGMENT } from '@/graphql/cart'

type CartHandlers = ReturnType<typeof createCartServerHandlers<{ fragment: typeof CART_FRAGMENT }>>
export type CartData = CartDataFromHandlers<CartHandlers>
export type CartLine = CartData['lines']['nodes'][number]
interface DrawerState {
  open: boolean
  show: (focus?: HTMLElement | null) => void
  choosing: boolean
  setChoosing: (value: boolean) => void
  readCart: () => CartState<CartData>
}

export const { CartProvider, useCart, useCartForm, useCartActions } = createCartComponents<CartHandlers>()
export const DrawerContext = createContext<DrawerState | null>(null)

export function useCartDrawer() {
  const context = useContext(DrawerContext)
  if (!context) throw new Error('Missing CartRoot')
  return context
}
