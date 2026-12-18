import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { useEffect, useState } from 'react'
import { MEGA_MENU_ARTICLES_QUERY, MEGA_MENU_COLLECTIONS_QUERY, MEGA_MENU_PRODUCTS_QUERY } from '@/graphql/menu'
import { ShopImage } from '@/components/product/Image'
import { ProductPrice } from '@/components/product/Price'
import { useShop } from '@/hooks/shop'
import { hoverImage } from '@/lib/product'
import type { LoaderContext, MenuItem } from '@/lib/shop'
import { storefront } from '@/lib/shopify/storefront'
import { loadDepartmentTags } from '@/loaders/catalog'
import { menuOverviewLinks, MenuLink } from './MenuLink'

async function panel(item: MenuItem, { locale, menu, t }: LoaderContext) {
  const links = menuOverviewLinks(item, t)
  const { kind, handle } = item
  const query = kind === 'blog' ? MEGA_MENU_ARTICLES_QUERY : kind === 'collections' ? MEGA_MENU_COLLECTIONS_QUERY : MEGA_MENU_PRODUCTS_QUERY
  const [response, tags] = await Promise.all([
    kind === 'link' ? null : storefront.query(query, {
      locale, cache: 'long',
      variables: kind === 'collections' ? undefined : { handle: handle || 'all', all: kind === 'products' }
    }),
    kind === 'collection' && handle && !item.children.length ? loadDepartmentTags(handle, locale) : []
  ])
  const data = response?.data
  const hidden = new Set(['featured', 'frontpage', ...menu.filter(i => i.kind === 'collection').map(i => i.handle)])
  const types = (data?.collections?.nodes ?? []).filter((c: any) => !hidden.has(c.handle))
  const order = menu.find(i => i.kind === 'collections')?.children.map(c => c.handle) ?? []
  const rank = (c: {handle:string}) => order.includes(c.handle) ? order.indexOf(c.handle) : order.length
  const tiles: any[] = kind === 'collections' ? types.sort((a:any,b:any) => Number(!!b.image) - Number(!!a.image) || rank(a) - rank(b)).slice(0,6)
    : data?.blog?.articles.nodes || data?.collection?.products.nodes || data?.products?.nodes || []
  if (kind === 'link') return { links, tiles: [] }
  if (item.children.length) links.push(...item.children.filter(c => kind !== 'collections' || !tiles.some(v => c.handle === v.handle)))
  else if (kind === 'collections') links.push(...types.slice(6).map((c:any) => ({ label: c.title, to: '/collections/' + c.handle })))
  else links.push(...types.filter((c:any) => kind === 'products' || (tags as string[]).includes(c.handle)).slice(0,6).map((c:any) => ({
    label: c.title, to: '/collections/' + (handle ? handle + '/' : '') + c.handle
  })))
  if (kind === 'blog') links.push({ label: t('megaMenu.allBlogs'), to: '/blogs' })
  return { tiles, links }
}

type Panel = Awaited<ReturnType<typeof panel>>
const panels = new WeakMap<MenuItem,Promise<Panel>>()
export function prefetchMenu(item: MenuItem, ctx: LoaderContext) {
  if (!panels.has(item)) panels.set(item, panel(item, ctx).catch(e => { panels.delete(item); throw e }))
  return panels.get(item)!
}

export function MegaMenu({ item, onClose }: { item: MenuItem, onClose: () => void }) {
  const ctx = useShop()
  const { locale, t } = ctx
  const [view, setView] = useState<Panel>()
  useEffect(() => {
    let mounted = true
    prefetchMenu(item, ctx).then(data => { if (mounted) setView(data) }).catch(() => {
      if (mounted) setView({ tiles: [], links: [...menuOverviewLinks(item, t), ...item.children] })
    })
    return () => { mounted = false }
  }, [item, ctx, t])
  const wide = view && [2,4].includes(view.tiles.length)
  return <div id="shop-menu" onClick={onClose} aria-label={t('megaMenu.label', { title: item.label })}
    className="absolute inset-x-0 top-full max-h-[calc(100dvh-60px)] overflow-y-auto bg-white">
    <div className={cn(
      'mx-auto grid max-w-334 grid-cols-[minmax(0,1fr)_345px]',
      'gap-16 px-12 pt-[47px] pb-18'
    )}>
      <div className={cn(
        '@container grid content-start gap-x-8 gap-y-10',
        wide ? 'grid-cols-2' : 'grid-cols-3'
      )}>
        {item.kind === 'link' && item.children.map(child => <div key={child.label}>
          <MenuLink to={child.to} className="link-hover text-[17px] font-medium">{child.label}</MenuLink>
          <div className="mt-3 space-y-2">{child.children.map(c => <MenuLink key={c.to} to={c.to} className="link-hover block text-sm text-muted">{c.label}</MenuLink>)}</div>
        </div>)}
        {!view && item.kind !== 'link' && Array.from({ length: 6 }, (_,i) => <div key={i} className="aspect-4/3 animate-pulse rounded-lg bg-elevated"/>)}
        {view?.tiles.map(tile => {
          const image = tile.images?.edges[0]?.node ?? tile.image
          const hover = tile.images ? hoverImage(tile) : undefined
          const collection = item.kind === 'collections'
          if (item.kind === 'blog') return <Link key={tile.id} to="/{-$locale}/blogs/$blogHandle/$articleHandle"
            params={{ blogHandle: item.handle!, articleHandle: tile.handle }} className="group flex h-64 flex-col rounded-lg bg-elevated p-7">
            <time className="text-sm text-muted">{new Intl.DateTimeFormat(locale, { dateStyle:'medium', timeZone:'UTC' }).format(new Date(tile.publishedAt))}</time>
            <h3 className="mt-3 line-clamp-2 text-[19px]/[1.3] font-medium">{tile.title}</h3><p className="mt-2.5 line-clamp-3 text-sm/[1.6] text-muted">{tile.excerpt}</p>
            <span className="link-underline mt-auto pt-5 text-sm text-toned">{t('megaMenu.readArticle')}</span>
          </Link>
          return <Link key={tile.id} to={ctx.path((collection ? '/collections/' : '/products/') + tile.handle)} className="group text-center">
            <span className={cn(
              'relative block overflow-hidden rounded-lg bg-elevated',
              wide ? 'h-[calc((100cqw-4rem)/4)]' : 'aspect-4/3'
            )}>
              {image && <ShopImage image={image} alt="" sizes="350px" maxWidth={1050} className={cn(
                'size-full transition-transform duration-500 group-hover:scale-104',
                collection ? 'object-cover object-[50%_30%]' : 'object-contain'
              )}/>}
              {hover && <ShopImage image={hover} alt="" sizes="350px" maxWidth={1050} className={cn(
                'absolute inset-0 size-full bg-elevated object-contain opacity-0',
                'transition duration-500 group-hover:scale-104 group-hover:opacity-100'
              )}/>}
            </span>
            <span className="mt-3.5 block text-[17px]/[1.25] font-medium">{tile.title}</span>
            <span className="mt-1.5 block text-sm text-muted">{tile.priceRange ? <ProductPrice price={tile.priceRange.minVariantPrice} from={tile.priceRange.minVariantPrice.amount !== tile.priceRange.maxVariantPrice.amount}/> : t('megaMenu.collection')}</span>
          </Link>
        })}
      </div>
      <div className="border-s border-default ps-16">{(view?.links || menuOverviewLinks(item, t)).map((link,i) =>
        <MenuLink key={i} to={link.to} className="link-hover flex h-[37px] items-center text-[15px] font-medium">{link.label}</MenuLink>)}</div>
    </div>
  </div>
}
