import { Link, useLocation, useRouter, useRouterState } from '@tanstack/react-router'
import { shopName } from '@/lib/config'
import { translator } from '@/i18n'
import { resolvePath } from '@/lib/urls'

export function StoreError() {
  const router = useRouter()
  const loading = useRouterState({ select: state => state.isLoading })
  // 根路由的 beforeLoad 也可能失败，不能依赖尚未创建的店铺上下文。
  const locale = useLocation({ select: location => resolvePath(location.pathname).locale })
  const t = translator(locale)
  const title = t('error.unknown')
  return <section className="px-6 pt-28 pb-30 text-center">
    <title>{title + ' | ' + shopName}</title>
    <p className="font-heading text-7xl font-medium tracking-[-0.02em] sm:text-8xl">500</p>
    <h1 className="mt-3.5 text-xl font-medium text-toned">{title}</h1>
    <Link to="/{-$locale}" className="shop-button mt-9">{t('error.home')}</Link>
    <a href="" className="ms-6 text-sm font-medium underline underline-offset-4" aria-disabled={loading}
      onClick={event => {
        event.preventDefault()
        if (!loading) void router.invalidate()
      }}>{t('error.retry')}</a>
  </section>
}
