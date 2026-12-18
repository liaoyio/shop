import { createContext, useContext } from 'react'
import { createStore, useStore } from 'zustand'
import type { LoaderContext } from '@/lib/shop'

export function createAssistantStore() {
  return createStore<'idle' | 'open' | 'closed'>(() => 'idle')
}

type Shop = LoaderContext & { assistant: ReturnType<typeof createAssistantStore> }
export const ShopContext = createContext<Shop | null>(null)
export function useShop() {
  const ctx = useContext(ShopContext)
  if (!ctx) throw Error('Shop context unavailable')
  return ctx
}

export function useAssistantOpen() {
  return useStore(useShop().assistant, state => state === 'open')
}
