import { useLayoutEffect, useRef } from 'react'
import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { useShop } from '@/hooks/shop'
import type { CollectionData } from '@/loaders/catalog'

export function Tabs({ tabs }: { tabs: CollectionData['tabs'] }) {
  const { t, path } = useShop()
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const root = ref.current
    if (!root) return
    const active = root.querySelector<HTMLElement>('[aria-current="page"]')
    if (active) {
      const rect = active.getBoundingClientRect()
      const nav = root.getBoundingClientRect()
      root.scrollBy({ left: rect.left + rect.width / 2 - (nav.left + nav.width / 2) })
    }
    const fade = () => {
      const left = Math.min(40, root.scrollLeft)
      const right = Math.min(40, Math.max(0, root.scrollWidth - root.clientWidth - root.scrollLeft))
      root.style.maskImage = `linear-gradient(to right, transparent, black ${left}px, black calc(100% - ${right}px), transparent)`
    }
    fade()
    const observer = new ResizeObserver(fade)
    observer.observe(root)
    root.addEventListener('scroll', fade)
    return () => { observer.disconnect(); root.removeEventListener('scroll', fade) }
  }, [tabs])
  if (tabs.length <= 1) return null
  return <div className="shadow-[inset_0_-1px_0_var(--ui-border)]">
    <nav ref={ref} className="flex gap-8 overflow-x-auto scrollbar-none" aria-label={t('collection.tabs.label')}>
      {tabs.map(({ to, active, label }, index) => {
        const internal = to.startsWith('/') && !to.includes('?')
        const Tab = internal ? Link : 'a'
        return <Tab key={index}
          {...internal ? { to: path(to), preload: 'viewport' as const, activeOptions: { exact: true, includeSearch: false } } : { href: path(to) }}
          className={cn(
            'relative shrink-0 pt-3.5 pb-4 text-sm font-medium transition-colors',
            'first:ms-auto last:me-auto',
            active ? [
              'text-highlighted after:absolute after:inset-x-0 after:bottom-0',
              'after:h-0.5 after:bg-primary',
            ] : 'text-muted hover:text-highlighted',
          )}>{label}</Tab>
      })}
    </nav>
  </div>
}
