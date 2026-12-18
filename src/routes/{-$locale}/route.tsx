import { createFileRoute } from '@tanstack/react-router'
import { isMarketPrefix } from '@/lib/urls'

export const Route = createFileRoute('/{-$locale}')({
  params: {
    parse: params => params.locale === undefined || isMarketPrefix(params.locale) ? params : false,
  },
})
