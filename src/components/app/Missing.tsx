import { lazy, Suspense } from 'react'
import { Link, useRouteContext } from '@tanstack/react-router'
import { useShop } from '@/hooks/shop'
import { shopName } from '@/lib/config'
import type { CardProduct } from '@/types/product'

const Card = lazy(() => import('@/components/product/Card').then(m => ({ default:m.ProductCard })))

export function Missing({ data }: { data?: unknown }) {
  const { t } = useShop()
  const { fallback } = useRouteContext({ from: '__root__' })
  const { resource, products = fallback ?? [] } = (data ?? {}) as { resource?: string, products?: CardProduct[] }
  return <>
    <section className="flex flex-col items-center px-6 pt-28 pb-30 text-center">
      <title>{t('error.notFound') + ' | ' + shopName}</title>
      <p className="font-heading text-7xl leading-none font-medium tracking-[-0.02em] sm:text-8xl">404</p>
      <h1 className="mt-3.5 text-xl/[1.4] font-medium text-toned">{t('error.notFound')}</h1>
      {resource && <p className="mt-3 text-[15px]/[1.6] text-muted">{t('error.' + resource)}</p>}
      <Link className="shop-button mt-9 min-w-60" to="/{-$locale}">{t('error.home')}</Link>
    </section>
    {!!products.length && <section className="shop-container pb-28">
      <div className="mb-8 flex items-end justify-between gap-6 border-t border-default pt-12">
        <h2 className="text-[32px]/[1.25] font-medium tracking-[-0.01em]">{t('home.products.bestsellers')}</h2>
        <Link to="/{-$locale}/collections/all" className="text-sm font-medium whitespace-nowrap underline underline-offset-4">{t('error.viewAll')}</Link>
      </div>
      <Suspense><div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
        {products.map(product => <Card key={product.id} product={product} quickAdd={false} inline/>)}
      </div></Suspense>
    </section>}
  </>
}
