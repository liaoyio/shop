import { cn } from 'cn'
import type { ComponentProps } from 'react'

export function QuickButton({ className, ...props }: ComponentProps<'button'>) {
  return <button {...props} className={cn(
    'inline-flex w-full h-10 items-center justify-center gap-1.5 rounded-md',
    'bg-default/86 px-2.5 text-[13px] font-medium text-highlighted backdrop-blur-sm',
    'transition-colors hover:bg-default active:bg-default',
    'hover:ring hover:ring-inset hover:ring-inverted/15',
    'outline-inverted/25 focus-visible:outline-3',
    'disabled:cursor-not-allowed disabled:opacity-75',
    className
  )} />
}
