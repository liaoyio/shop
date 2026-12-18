import { useNavigate } from '@tanstack/react-router'
import { normalizeCollectionSearch } from '@shopify/hydrogen'
import { CollectionProvider } from '@shopify/hydrogen/react'
import { useShop } from '@/hooks/shop'
import type { Listing } from '@/types/catalog'
import { Products } from './Products'

export function Browser({ data }: { data: Listing }) {
  const { path, pathname } = useShop()
  const navigate = useNavigate()
  const change = async (search: string) => {
    const query = normalizeCollectionSearch(search)
    await navigate({ href: path(pathname) + (query ? `?${query}` : ''), replace: !!data.dataSearch, resetScroll: false })
  }
  return <CollectionProvider
   data={{ handle: data.handle, dataSearch: data.dataSearch }} urlSearch={data.dataSearch} onChange={change}>
    <Products data={data} navigate={change} />
  </CollectionProvider>
}
