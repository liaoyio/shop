import { Drawer } from '@base-ui/react/drawer'
import { useRouter } from '@tanstack/react-router'
import { useLatest } from 'ahooks'
import { cn } from 'cn'
import { X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { DrawerContext, useCart } from '@/hooks/cart'
import { useShop } from '@/hooks/shop'
import { CartAnalytics, CartView } from './Analytics'
import { CartDiscounts } from './Discounts'
import { CartLines } from './Lines'
import { CartSummary } from './Summary'

export function CartDrawer({ children }: { children: ReactNode }) {
  const { t } = useShop()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const [analytics, setAnalytics] = useState(false)
  const trigger = useRef<HTMLElement | null>(null)
  const state = useCart(state => state)
  const current = useLatest(state)
  const count = state.data.totalQuantity
  const hasLines = state.data.lines.nodes.length > 0
  const show = useCallback((focus?: HTMLElement | null) => {
    trigger.current = focus ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
    setOpen(true)
  }, [])
  const context = useMemo(() => ({ open, show, choosing, setChoosing, readCart: () => current.current }), [open, choosing, show])

  useEffect(() => {
    setAnalytics(!!window.Shopify?.analytics)
    window.Shopify?.actions?.openCart?.configure({ handler: async () => show() })
    return router.subscribe('onResolved', () => setOpen(false))
  }, [router, show])

  return (
    <DrawerContext.Provider value={context}>
      {analytics && <CartAnalytics />}
      {children}
      <Drawer.Root open={open} swipeDirection="right" onOpenChange={setOpen}>
        <Drawer.Portal>
          <Drawer.Backdrop className={cn(
            'fixed inset-0 z-60 bg-inverted/42 transition-opacity duration-300',
            'data-ending-style:opacity-0 data-starting-style:opacity-0'
          )} />
          <Drawer.Viewport className="fixed inset-0 z-60 flex justify-end">
            <Drawer.Popup
              initialFocus
              finalFocus={() => {
                if (trigger.current?.isConnected) trigger.current.focus({ preventScroll: true })
                return false
              }}
              className={cn(
                'flex size-full flex-col overflow-hidden bg-default outline-none sm:max-w-115',
                'translate-x-(--drawer-swipe-movement-x) transition-transform duration-300',
                'ease-out data-swiping:transition-none',
                'data-ending-style:translate-x-full data-starting-style:translate-x-full'
              )}
            >
              <div className={cn(
                'flex h-(--ui-header-height) shrink-0 items-center justify-between',
                'border-b border-transparent ps-6 pe-4'
              )}>
                <Drawer.Title className="flex grow items-center gap-2.5 text-xl font-medium text-highlighted">
                  {t('cart.title')}
                  <span className={cn(
                    'inline-flex h-6 min-w-6 items-center justify-center rounded-full',
                    'bg-elevated px-1.75 text-xs text-toned tabular-nums'
                  )}>{count}</span>
                </Drawer.Title>
                <Drawer.Description className="sr-only">{t('cart.description')}</Drawer.Description>
                <Drawer.Close aria-label={t('close')} className="icon-button">
                  <X size={20} />
                </Drawer.Close>
              </div>
              <CartLines />
              <CartView />
              {hasLines && (
                <div className="max-h-[65dvh] shrink-0 overflow-y-auto border-t border-default px-6 pt-5 pb-6">
                  <CartDiscounts />
                  <CartSummary />
                </div>
              )}
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    </DrawerContext.Provider>
  )
}
