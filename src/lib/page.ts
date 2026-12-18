import type { ParsedLocation } from '@tanstack/react-router'
import type { LayoutData } from '@/loaders/layout'
import { contextFor } from './shop'
import { metadata, type Seo } from './seo'

type PageContext = { layout: LayoutData }

export function shopFor({ context, location }: {
  context: PageContext
  location: Pick<ParsedLocation, 'pathname' | 'searchStr'>
}) {
  return contextFor(context.layout, location.pathname, location.searchStr)
}

export function pageHead({ match, loaderData }: {
  match: { context: PageContext, pathname: string }
  loaderData?: { seo: Seo }
}) {
  if (!loaderData) return {}
  return metadata(contextFor(match.context.layout, match.pathname), loaderData.seo)
}
