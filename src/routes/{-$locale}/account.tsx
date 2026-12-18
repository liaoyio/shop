import { createFileRoute, Link, Outlet } from '@tanstack/react-router'
import { loadCustomerName, requireAccount } from '@/loaders/account'
import { shopFor } from '@/lib/page'
import { useShop } from '@/hooks/shop'

export const Route = createFileRoute('/{-$locale}/account')({
  beforeLoad: opts => requireAccount(shopFor(opts)),
  loader: ({ context }) => loadCustomerName(context.locale),
  component: Account
})

function Account() {
  const { t } = useShop()
  const name = Route.useLoaderData()
  return <div className="shop-container pb-24">
    <header className="pt-12 pb-7 text-center">
      <h1 className="text-[40px]/[1.1] font-medium">{name ? t('account.greeting', { name }) : t('account.welcome')}</h1>
      <form method="post" action="/account/logout" className="mt-3.5">
        <button className="text-sm font-medium text-error">{t('account.logout')}</button>
      </form>
    </header>
    <nav aria-label={t('account.label')} className="flex gap-2 border-b border-default">
      {(['orders', 'profile', 'addresses'] as const).map(key => (
        <Link key={key} to={`/{-$locale}/account/${key}`} className="p-3 text-sm font-medium"
          activeProps={{ className: 'border-b-2 border-inverted' }}
          inactiveProps={{ className: 'text-muted' }}
        >{t('account.' + key + '.title')}</Link>
      ))}
    </nav>
    <div className="mx-auto max-w-240 pt-12"><Outlet/></div>
  </div>
}
