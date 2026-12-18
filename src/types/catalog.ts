import type { ImageData } from './product'

export interface CollectionLink {
  handle: string
  title: string
}

export interface Feature extends CollectionLink {
  id: string
  tagline?: string
  image: ImageData
  portraitImage?: ImageData
  product?: CollectionLink & { customizable: boolean }
}

export interface PageInfo {
  hasNextPage: boolean
  hasPreviousPage: boolean
  startCursor?: string | null
  endCursor?: string | null
}

export interface Listing {
  pathname: string
  handle: string
  dataSearch: string
  nodes: any[]
  pageInfo: PageInfo
  filters: any[]
  term?: string
  totalCount?: number
  currencyCode?: string
  clientFiltered?: boolean
}
