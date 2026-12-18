import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { Image as ImageIcon } from 'lucide-react'
import { useId } from 'react'
import { useShop } from '@/hooks/shop'
import { cardPrice } from '@/lib/product'
import type { CardProduct } from '@/types/product'
import { ShopImage } from './Image'
import { ProductPrice } from './Price'

export function Complementary({ products }: { products: CardProduct[] }) {
  const { t } = useShop()
  const id = useId()
  return (
    <section aria-labelledby={id} className="mt-8">
      <h2 id={id} className="mb-3.5 text-center text-xl font-medium">{t('product.complementary')}</h2>
      <ul className="flex flex-col gap-2.5">
        {products.slice(0, 3).map(product => {
          const image = product.images.edges[0]?.node
          return (
            <li key={product.id}>
              <Link to="/{-$locale}/products/$handle" params={{ handle: product.handle }}
                className={cn(
                  'flex items-center gap-3.5 rounded-md p-2 pe-5 ring ring-accented ring-inset',
                  'transition-shadow duration-200 outline-primary/25',
                  'hover:ring-inverted/45 focus-visible:outline-3'
                )}>
                {image ? (
                  <ShopImage image={image} alt={image.altText ?? product.title} width={56} height={56}
                    loading="lazy" className="size-14 shrink-0 rounded bg-elevated object-cover" />
                ) : (
                  <span className="grid size-14 shrink-0 place-items-center rounded bg-elevated"><ImageIcon size={24} /></span>
                )}
                <span className="min-w-0 flex-1 truncate text-[15px] text-highlighted">{product.title}</span>
                <ProductPrice {...cardPrice(product)} className="shrink-0 text-sm text-muted" />
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
