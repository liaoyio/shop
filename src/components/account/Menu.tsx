import { Popover } from '@base-ui/react/popover'
import { Link } from '@tanstack/react-router'
import { cva } from 'class-variance-authority'
import { cn } from 'cn'
import { UserRound, UserRoundCheck, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useCustomerSession } from '@/hooks/account'
import { useShop } from '@/hooks/shop'
import { accountEnabled, accountOrigin } from '@/lib/config'
import type { CustomerSession } from '@/types/account'

const accountAction = cva('shop-button', {
  variants: { secondary: { true: 'bg-elevated text-default' } }
})

export function AccountMenu({ initialSession }: { initialSession?: CustomerSession }) {
  const { t, path, locale, language, pathname, search } = useShop()
  const session = useCustomerSession(locale, initialSession)
  const [open, setOpen] = useState(false)
  useEffect(() => { setOpen(false) }, [pathname])

  if (!(session?.isEnabled ?? accountEnabled) && !accountOrigin) return null
  const signed = session?.isLoggedIn
  return <Popover.Root open={open} onOpenChange={setOpen}>
    <Popover.Trigger className="icon-button" aria-label={t('account.label')}>{signed ? <UserRoundCheck size={20}/> : <UserRound size={20}/>}</Popover.Trigger>
    <Popover.Portal><Popover.Positioner sideOffset={8} align="end" className="z-80">
      <Popover.Popup className={cn(
        'w-80 max-w-[calc(100vw-2rem)] rounded-lg bg-white p-6',
        'shadow-lg ring ring-default'
      )}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <Popover.Title className="font-sans text-[15px] font-medium">{t(signed ? 'account.menu.title' : 'account.signIn.title')}</Popover.Title>
          <Popover.Close aria-label={t('account.menu.close')} className="icon-button -me-2 -mt-1.5 size-8"><X size={18}/></Popover.Close>
        </div>
        {accountOrigin ? <div className="flex flex-col gap-3">
          <p className="truncate text-sm text-muted">{new URL(accountOrigin).hostname}</p>
          <a href={accountOrigin + path('/account')} target="_blank" rel="noopener noreferrer" className={accountAction()}>{t('account.signIn.action')}</a>
          <a href={accountOrigin + path('/account/orders')} target="_blank" rel="noopener noreferrer" className={accountAction({ secondary: true })}>{t('account.menu.orders')}</a>
        </div> : signed ? <form method="post" action="/account/logout" className="flex flex-col gap-3">
          <Link className={accountAction()} to="/{-$locale}/account/orders">{t('account.menu.orders')}</Link>
          <Link className={accountAction({ secondary: true })} to="/{-$locale}/account/profile">{t('account.menu.profile')}</Link>
          <button type="submit" className="text-sm text-error">{t('account.logout')}</button>
        </form> : <form action="/account/login" className="flex flex-col gap-3">
          <input className="shop-field" name="login_hint" placeholder={t('account.profile.email')} aria-label={t('account.profile.email')} type="email" autoComplete="email"/>
          <input type="hidden" name="locale" value={language.toLowerCase()}/>
          <button className={accountAction()} name="return_to" value={path('/account')}>{t('account.signIn.action')}</button>
          <button className={accountAction({ secondary: true })} name="return_to" value={path('/account/orders')}>{t('account.menu.orders')}</button>
        </form>}
      </Popover.Popup>
    </Popover.Positioner></Popover.Portal>
    {new URLSearchParams(search).get('login') === 'failed' && <p role="alert" className="fixed end-6 bottom-6 rounded-lg bg-white p-5 text-error shadow-lg">{t('account.toast.error.login')} {t('account.toast.error.tryAgain')}</p>}
  </Popover.Root>
}
