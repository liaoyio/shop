import { cn } from 'cn'
import { useCollection } from '@shopify/hydrogen/react'
import { usePages } from '@/components/Pagination'
import { ProductCard } from '@/components/product/Card'
import { useFilterTool } from '@/hooks/filter-tool'
import { useShop } from '@/hooks/shop'
import type { ListingProps } from './Filters'
import { Toolbar } from './Toolbar'

export function Products({ data, navigate }: ListingProps) {
  const { t } = useShop()
  const pages = usePages(data)
  const listing = { ...data, nodes: pages.nodes, pageInfo: pages.pageInfo }
  const filtering = useCollection(state => state.status === 'loading')
  const loading = filtering || pages.pending
  useFilterTool(listing, navigate)
  return <>
    <Toolbar data={listing} navigate={navigate} />
    {pages.before}
    {pages.nodes.length ? <>
      <h2 className="sr-only">{t('breadcrumb.products')}</h2>
      <div ref={pages.list} aria-busy={loading} className={cn(
        'grid grid-cols-2 gap-x-5 gap-y-12 lg:grid-cols-4',
        'transition-opacity aria-busy:opacity-50',
      )}>
        {pages.nodes.map((product, index) => <ProductCard key={product.id} product={product}
          loading={index < 4 ? 'eager' : 'lazy'} fetchPriority={index < 2 ? 'high' : undefined} />)}
      </div>
    </> : !loading && <p className="py-24 text-center text-[15px] text-muted">{t('collection.products.notFound')}</p>}
    {pages.after}
  </>
}
