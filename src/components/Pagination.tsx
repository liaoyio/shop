import { useLayoutEffect, useRef, type MouseEvent } from 'react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { cn } from 'cn'
import { uniqBy } from 'es-toolkit/array'
import { ArrowDown, ArrowUp, LoaderCircle } from 'lucide-react'
import { useShop } from '@/hooks/shop'
import type { PageInfo } from '@/types/catalog'

interface Page {
  scope: string
  dataSearch: string
  nodes: any[]
  pageInfo: PageInfo
}

// 浏览器返回列表时恢复已展开的页。服务端始终只渲染 URL 中指定的一页。
const visited = new Map<string, Page>()

function splitCursor(search: string) {
  const params = new URLSearchParams(search)
  const after = params.get('after')
  const before = params.get('before')
  params.delete('after')
  params.delete('before')
  return { base: params.toString(), after, before }
}

function direction(page: Page, search: string) {
  const cursor = splitCursor(search)
  if (splitCursor(page.dataSearch).base !== cursor.base) return
  if (cursor.after && cursor.after === page.pageInfo.endCursor) return 'after'
  if (cursor.before && cursor.before === page.pageInfo.startCursor) return 'before'
}

export function mergePages(previous: Page | undefined, page: Page): Page {
  if (previous?.scope !== page.scope) return page
  if (previous.dataSearch === page.dataSearch) return previous
  const side = direction(previous, page.dataSearch)
  if (!side) return page
  const [first, last] = side === 'after' ? [previous, page] : [page, previous]
  return {
    ...page, nodes: uniqBy([...first.nodes, ...last.nodes], node => node.id),
    pageInfo: {
      hasPreviousPage: first.pageInfo.hasPreviousPage, startCursor: first.pageInfo.startCursor,
      hasNextPage: last.pageInfo.hasNextPage, endCursor: last.pageInfo.endCursor,
    },
  }
}

export function usePages({ pathname, dataSearch, nodes, pageInfo }: Omit<Page, 'scope'> & { pathname: string }, blog = false) {
  // 导航期间地址栏会先指向详情页，列表仍应按它请求时的路径缓存。
  const { locale, path, t, search } = useShop()
  const navigate = useNavigate()
  const previous = useRef<Page | undefined>(undefined)
  const list = useRef<HTMLDivElement>(null)
  const anchor = useRef<number | undefined>(undefined)
  const pending = useRouterState({ select: state => state.isLoading ? state.location.searchStr : undefined })
  const scope = `${locale}:${pathname}`
  const key = `${scope}?${dataSearch}`
  const remembered = previous.current?.scope !== scope && visited.get(key)
  const page = remembered && nodes.every(node => remembered.nodes.some(saved => saved.id === node.id))
    ? remembered : mergePages(previous.current, { dataSearch, nodes, pageInfo, scope })
  const loading = pending && direction(page, pending)
  // 路由会先更新 URL，新排序或筛选的游标要等本页商品加载后才能使用。
  const stale = search.replace(/^\?/, '') !== dataSearch
  const measure = () => list.current ? list.current.getBoundingClientRect().bottom + window.scrollY : undefined

  useLayoutEffect(() => {
    const before = previous.current
    previous.current = page
    visited.delete(key)
    visited.set(key, page)
    if (visited.size > 20) visited.delete(visited.keys().next().value!)
    if (!before || before.dataSearch === page.dataSearch) return
    const bottom = anchor.current
    anchor.current = undefined
    if (bottom !== undefined && direction(before, page.dataSearch) === 'before') {
      const id = requestAnimationFrame(() => {
        const next = measure()
        if (next !== undefined) window.scrollBy({ top: next - bottom, behavior: 'instant' })
      })
      return () => cancelAnimationFrame(id)
    }
  }, [key, page])

  function button(side: 'before' | 'after') {
    const info = page.pageInfo
    const back = side === 'before'
    if (!(back ? info.hasPreviousPage : info.hasNextPage)) return null
    const cursor = back ? info.startCursor : info.endCursor
    const params = new URLSearchParams(splitCursor(dataSearch).base)
    if (cursor) params.set(side, cursor)
    const href = path(pathname) + (params.size ? `?${params}` : '')
    const Icon = back ? ArrowUp : ArrowDown
    function follow(event: MouseEvent) {
      if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
      event.preventDefault()
      if (stale) return
      if (back) anchor.current = measure()
      void navigate({ href, replace: true, resetScroll: false })
    }
    return (
      <a href={href} onClick={follow} aria-disabled={stale} aria-busy={loading === side}
        className={cn(
          'mx-auto flex h-11 w-fit min-w-60 items-center justify-center gap-2',
          back ? (blog ? 'mb-10' : 'mb-12') : (blog ? 'mt-12' : 'mt-16'),
          'rounded-md bg-elevated px-6 text-sm font-medium text-highlighted',
          'transition-colors hover:bg-inverted/8',
        )}>
        {loading === side ? <LoaderCircle className="size-4 animate-spin" /> : blog && <Icon className="size-4" />}
        {t(back ? 'pagination.previous' : 'pagination.next')}
      </a>
    )
  }

  return {
    list, nodes: page.nodes, pageInfo: page.pageInfo, before: button('before'), after: button('after'),
    pending: pending !== undefined && !loading && pending.replace(/^\?/, '') !== dataSearch,
  }
}
