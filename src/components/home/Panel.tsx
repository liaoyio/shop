import { cn } from 'cn'
import { useShop } from '@/hooks/shop'
import type { Feature } from '@/types/catalog'
import { CoverImage } from './CoverImage'
import { ShopLink } from './ShopLink'

export function Panel({ item, wide }: { item: Feature, wide: boolean }) {
  const { t } = useShop()
  return <section className={cn(
    'group relative isolate flex min-h-160 flex-col items-center overflow-hidden',
    'bg-accented px-6 py-14 text-center md:min-h-205',
    'after:image-scrim after:absolute after:inset-0 after:-z-10',
  )}>
    <CoverImage item={item} panel wide={wide} />
    <div className="flex flex-1 flex-col justify-center pb-10">
      <h2 className="text-5xl/[1.05] font-semibold tracking-[-0.02em] text-inverted">{item.title}</h2>
      {item.tagline && <p className="mx-auto mt-3 max-w-md text-lg font-medium text-inverted">{item.tagline}</p>}
    </div>
    <ShopLink to={`/collections/${item.handle}`} placement="panel">
      {t('home.collection.shop', { collection: item.title })}
    </ShopLink>
  </section>
}
