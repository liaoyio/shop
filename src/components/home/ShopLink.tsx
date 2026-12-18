import { Link } from '@tanstack/react-router'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'
import { useShop } from '@/hooks/shop'

const shopLink = cva(cn(
  'h-11 items-center justify-center gap-2 rounded-md px-6',
  'text-sm font-medium transition-colors md:min-w-60',
), {
  variants: {
    appearance: {
      primary: 'bg-primary/86 text-inverted hover:bg-primary',
      glass: cn(
        'bg-default/72 text-highlighted backdrop-blur-sm hover:bg-default/92',
        'focus-visible:outline-3 outline-inverted/25',
      ),
    },
    placement: {
      hero: 'inline-flex',
      panel: 'inline-flex w-full max-w-90 md:w-auto',
      footer: 'mx-auto mt-12 flex w-full max-w-90 md:w-fit',
    },
  },
  defaultVariants: { appearance: 'primary', placement: 'hero' },
})

type ShopLinkProps = VariantProps<typeof shopLink> & { to: string, children: string }

export function ShopLink({ appearance, placement, to, children }: ShopLinkProps) {
  const { path } = useShop()
  return <Link className={shopLink({ appearance, placement })} to={path(to)}>{children}</Link>
}
