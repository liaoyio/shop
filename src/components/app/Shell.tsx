import { lazy, Suspense, type ReactNode } from 'react'
import { useStore } from 'zustand'
import { useShop } from '@/hooks/shop'
import type { LayoutData } from '@/loaders/layout'
import { AgentActivity } from './AgentActivity'
import { AssistantButton } from './AssistantButton'
import { Footer } from './Footer'
import { Header } from './Header'

const Assistant = lazy(() => import('./Assistant'))

function AssistantPanel() {
  const { assistant } = useShop()
  const mounted = useStore(assistant, state => state !== 'idle')
  return mounted && <Suspense><Assistant/></Suspense>
}

export function Shell({ children, layout }: { children: ReactNode, layout: LayoutData }) {
  return <div className="flex">
    <div className="relative min-w-0 flex-1">
      <Header layout={layout}/>
      <main id="main" tabIndex={-1} className="min-h-[calc(100dvh-var(--ui-header-height))] outline-none">{children}</main>
      <AssistantButton/>
      <Footer layout={layout}/>
      <AgentActivity/>
    </div>
    <AssistantPanel/>
  </div>
}
