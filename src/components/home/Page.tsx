import { Hydrate } from '@tanstack/react-start'
import { load, visible } from '@tanstack/react-start/hydration'
import { cn } from 'cn'
import { ProductCard } from '@/components/product/Card'
import { useShop } from '@/hooks/shop'
import type { loadHome } from '@/loaders/catalog'
import { Hero } from './Hero'
import { Panel } from './Panel'
import { ShopLink } from './ShopLink'

type Home = Awaited<ReturnType<typeof loadHome>>

function Panels({ items }: { items: Home['panels'] }) {
  if (!items.length) return null
  return <div className={cn('grid', items.length > 1 && 'md:grid-cols-2')}>
    {items.map(item => <Panel key={item.id} item={item} wide={items.length === 1} />)}
  </div>
}

export function HomePage({ data }: { data: Home }) {
  const { t } = useShop()
  return <>
    <h1 className="sr-only">{t('home.title')}</h1>
    <Hero items={data.hero} />
    <Panels items={data.panels.slice(0, 2)} />
    {!!data.bestsellers.length && <section aria-labelledby="bestsellers" className="shop-container pt-24 pb-26">
      <div className="mb-12 text-center">
        <h2 id="bestsellers" className="text-4xl font-medium text-highlighted">{t('home.products.bestsellers')}</h2>
        <p className="mx-auto mt-2 max-w-130 text-[15px]/[1.6] text-muted">{t('home.products.description')}</p>
      </div>
      <Hydrate when={import.meta.env.DEV ? load() : visible()} split={false}>
        <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
          {data.bestsellers.map(product => <ProductCard key={product.id} product={product} quickAdd={false} />)}
        </div>
      </Hydrate>
      <ShopLink placement="footer" to="/collections/all">{t('home.products.all')}</ShopLink>
    </section>}
    <Panels items={data.panels.slice(2, 4)} />
  </>
}
