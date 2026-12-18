import { CollectionView } from '@shopify/hydrogen/react'
import type { CollectionData } from '@/loaders/catalog'
import { Browser } from './Browser'
import { ListingHeader } from './ListingHeader'
import { Tabs } from './Tabs'

export function CollectionPage({ data }: { data: CollectionData }) {
  const { collection, tabs, listing } = data
  const products = <Browser data={listing} />
  return <div className="shop-container pb-24">
    <ListingHeader title={collection.title}>
      {collection.description && <p className="mx-auto mt-2.5 max-w-130 text-[15px]/[1.6] text-muted">{collection.description}</p>}
    </ListingHeader>
    <Tabs tabs={tabs} />
    {collection.id ? <CollectionView collection={collection} productsCount={listing.nodes.length}>{products}</CollectionView> : products}
  </div>
}
