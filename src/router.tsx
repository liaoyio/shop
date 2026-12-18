import { createRouter } from '@tanstack/react-router'
import { StoreError } from '@/components/app/StoreError'
import { routeTree } from './routeTree.gen'
import { parseSearch, stringifySearch } from '@/lib/urls'

export function getRouter() {
  return createRouter({
    routeTree, parseSearch, stringifySearch,
    defaultErrorComponent: StoreError,
    notFoundMode: 'root',
    scrollRestoration: true,
    defaultPendingMs: 1000,
    defaultPreload: false,
  })
}

declare module '@tanstack/react-router' {
  interface Register { router: ReturnType<typeof getRouter> }
}
