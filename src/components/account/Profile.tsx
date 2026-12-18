import { cn } from 'cn'
import { useState } from 'react'
import { UpdateCustomer } from '@/graphql/customer'
import { useShop } from '@/hooks/shop'
import { useTool } from '@/hooks/tools'
import type { ProfileProps } from '@/types/account'
import { emptyToolSchema, Form, useMutation } from './Form'

export function Profile({ customer }: ProfileProps) {
  const { t } = useShop()
  const { firstName, lastName } = customer
  const [editing, setEditing] = useState(false)
  const { feedback, mutate, loading, clear } = useMutation('profile')
  const begin = () => { clear(); setEditing(true) }
  useTool('edit_profile', 'Open the customer name form.', emptyToolSchema, () => { begin(); return 'Profile form opened.' })
  return <section>
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <h2 className="text-2xl font-medium">{t('account.profile.title')}</h2>
      {!editing && <button className="shop-button" onClick={begin}>{t('account.profile.edit')}</button>}
    </div>
    {editing ? <Form profile initial={{ firstName, lastName }} loading={loading}
      close={() => setEditing(false)} save={input => mutate(UpdateCustomer, input, 'updated')}/> :
      <dl className="border-t border-default">{Object.entries({
        name:[firstName,lastName].filter(Boolean).join(' '), email:customer.emailAddress?.emailAddress,
        phone:customer.phoneNumber?.phoneNumber, address:customer.defaultAddress?.formatted.join(', ')
      }).map(([key, value]) => <div key={key} className={cn(
        'grid gap-1 border-b border-default py-5',
        'md:grid-cols-[220px_minmax(0,1fr)] md:gap-4'
      )}>
        <dt className="text-sm text-muted">{t('account.profile.' + key)}</dt><dd className="text-[15px] wrap-break-word">{value || t('account.profile.empty')}</dd>
      </div>)}</dl>}
    {feedback}
    <p className="mt-6 text-[13px]/[1.6] text-muted">{t('account.profile.managedByShopify')}</p>
  </section>
}
