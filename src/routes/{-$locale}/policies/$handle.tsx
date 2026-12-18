import { createFileRoute, Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { useShop } from '@/hooks/shop'
import { pageHead, shopFor } from '@/lib/page'
import { ShopifyHtml } from '@/components/ShopifyHtml'
import { Header } from '@/components/content/Header'
import { loadPolicy } from '@/loaders/content'

export const Route = createFileRoute('/{-$locale}/policies/$handle')({
  loader: opts => loadPolicy(shopFor(opts), opts.params.handle),
  head: pageHead,
  component: Policy,
})

function Policy() {
  const { policy, policies, body } = Route.useLoaderData()
  const { t } = useShop()
  return <div className="shop-container pb-30">
    <Header title={policy.title} className="pb-14" />
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,680px)_minmax(0,1fr)] lg:gap-x-16">
      <nav className="sticky top-24 hidden w-50 gap-0.5 self-start justify-self-end lg:grid" aria-label={t('policies.title')}>
        <h2 className="mb-1.5 px-3 py-1.5 text-[13px] font-normal text-muted">{t('policies.title')}</h2>
        {policies.map(item => <Link key={item.id} to="/{-$locale}/policies/$handle" params={{ handle: item.handle }}
          className={cn(
            'rounded-md px-3 py-2 text-sm text-muted transition-colors hover:bg-elevated',
            'data-[status=active]:bg-elevated data-[status=active]:font-medium',
            'data-[status=active]:text-highlighted'
          )}>
          {item.title}
        </Link>)}
      </nav>
      <ShopifyHtml value={body} className="mx-auto w-full max-w-170 lg:mx-0" />
    </div>
  </div>
}
