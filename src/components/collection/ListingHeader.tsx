import type { ReactNode } from 'react'

export function ListingHeader({ title, children }: { title: string, children: ReactNode }) {
  return <header className="pt-12 pb-8 text-center">
    <h1 className="text-[40px]/[1.1] font-medium text-highlighted text-balance">{title}</h1>
    {children}
  </header>
}
