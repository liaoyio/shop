import { cva } from 'class-variance-authority'
import { cn } from 'cn'

export const cartButton = cva(cn(
  'inline-flex items-center justify-center gap-2 rounded-md font-medium',
  'transition-colors focus-visible:outline-3',
  'disabled:cursor-not-allowed disabled:opacity-75'
), {
  variants: {
    intent: {
      primary: cn(
        'h-11 bg-primary/86 text-sm text-inverted hover:bg-primary active:bg-primary',
        'disabled:bg-primary/86 aria-disabled:bg-primary/86',
        'aria-disabled:cursor-not-allowed aria-disabled:opacity-75'
      ),
      secondary: cn(
        'bg-elevated text-highlighted hover:bg-inverted/8 active:bg-inverted/8',
        'focus-visible:bg-inverted/8'
      )
    }
  },
  defaultVariants: { intent: 'secondary' }
})
