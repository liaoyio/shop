import { cn } from 'cn'
import { ShopImage } from '@/components/product/Image'
import { ProductPrice } from '@/components/product/Price'
import type { ProductOption } from '@/components/product/types'
import { useProductForm } from '@/hooks/product'
import { useShop } from '@/hooks/shop'
import type { FormProduct } from '@/types/product'
import { OptionLink } from './Value'

function kindOf({ values }: ProductOption, compact: boolean) {
  if (values.every(value => value.swatch?.color)) return 'color'
  if (values.every(value => value.swatch?.image?.previewImage?.url)) return 'image'
  return values.every(value => value.name.length <= 8) && (compact || values.length > 4) ? 'tile' : 'card'
}

export function ProductOptions({ product, compact }: { product: FormProduct, compact: boolean }) {
  const { t } = useShop()
  const { options, register } = useProductForm()
  if (!options.some(option => option.values.length > 1)) return null
  return (
    <div className={cn('flex flex-col gap-7', compact && 'mt-8')}>
      {options.map(option => {
        const { name, values } = option
        const kind = kindOf(option, compact)
        const selected = values.find(value => value.selected)
        const images = values.map(value => value.variant?.image?.url)
        const chip = images.length > 1 && images.every(Boolean) && new Set(images).size === images.length
        const swatch = kind === 'color' || kind === 'image'
        return (
          <fieldset key={name} className="min-w-0">
            <legend className="mb-3.5 w-full text-center text-xl font-medium">{name}</legend>
            <div className={cn(
              swatch && 'flex flex-wrap justify-center gap-3',
              kind === 'card' && 'flex flex-col gap-2.5',
              kind === 'tile' && ['grid gap-2.5', chip ? 'grid-cols-3' : 'grid-cols-4']
            )}>
              {values.map(value => (
                <OptionLink key={value.name} value={value} product={product} compact={compact} kind={kind}
                  select={register('optionValue', { optionName: name, value: value.name }).onClick}>
                  {kind === 'color' ? null : kind === 'image' ? (
                    <ShopImage image={value.swatch?.image?.previewImage} alt="" width={40} height={40} className="size-full object-cover" />
                  ) : (
                    <>
                      <span className={cn(
                        'inline-flex min-w-0 items-center gap-2.5',
                        !value.available && 'line-through'
                      )}>
                        {chip && value.variant?.image && (
                          <span className={cn(
                            'relative size-5 shrink-0 overflow-hidden rounded-full bg-elevated',
                            'after:absolute after:inset-0 after:rounded-full',
                            'after:inset-ring after:inset-ring-inverted/12'
                          )}>
                            <ShopImage image={value.variant.image} alt="" width={60} height={60} className="size-full scale-300 object-cover" />
                          </span>
                        )}
                        {value.name}
                      </span>
                      {kind === 'card' && (value.exists && !value.available
                        ? <span className="text-sm text-muted">{t('product.soldOut')}</span>
                        : value.variant && <ProductPrice price={value.variant.price} compareAtPrice={value.variant.compareAtPrice} className="font-normal text-muted" />)}
                    </>
                  )}
                </OptionLink>
              ))}
            </div>
            {swatch && selected && <p className="mt-3.5 text-center text-sm text-muted">{selected.name}</p>}
          </fieldset>
        )
      })}
    </div>
  )
}
