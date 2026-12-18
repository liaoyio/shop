import { Dialog } from '@base-ui/react/dialog'
import { cn } from 'cn'
import { useState } from 'react'
import { CreateCustomerAddress, DeleteCustomerAddress, UpdateCustomerAddress } from '@/graphql/customer'
import { useShop } from '@/hooks/shop'
import { useTool } from '@/hooks/tools'
import type { AddressesProps, FormProps } from '@/types/account'
import { emptyToolSchema, Form, useMutation } from './Form'

export function Addresses({ customer }: AddressesProps) {
  const { t } = useShop()
  const { feedback, mutate, loading, clear } = useMutation('addresses')
  const [editing, setEditing] = useState<FormProps['initial']>()
  const [deleting, setDeleting] = useState<string>()
  const addresses = customer.addresses.edges.map(({ node }) => ({ ...node, isDefault: node.id === customer.defaultAddress?.id }))
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
  const begin = (address: FormProps['initial'] = {}) => { clear(); setEditing(address) }
  useTool('new_address','Open a new address form.', emptyToolSchema, () => { begin(); return 'Address form opened.' })
  useTool('edit_address','Open a saved address for editing by its 1-based position.', {
    type:'object', properties:{ index:{ type:'integer', minimum:1, maximum:addresses.length } }, required:['index']
  }, ({ index }) => {
    if (!addresses[index-1]) throw Error('Address not found')
    begin(addresses[index-1])
    return 'Address form opened.'
  }, !!addresses.length)
  return <section>
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div><h2 className="text-2xl font-medium">{t('account.addresses.title')}</h2><p className="mt-1.5 text-[15px] text-muted">{t('account.addresses.description')}</p></div>
      {!editing && <button className="shop-button" onClick={() => begin()}>{t('account.addresses.add')}</button>}
    </div>
    {editing && <Form key={editing.id ?? 'new'} initial={editing} loading={loading} close={() => setEditing(undefined)}
      save={input => mutate(editing.id ? UpdateCustomerAddress : CreateCustomerAddress,input,editing.id ? 'updated' : 'created')}/>}
    {feedback}
    {!addresses.length && !editing && <p className="py-16 text-center text-muted">{t('account.addresses.empty')}</p>}
    {!!addresses.length && <div className="grid gap-4 md:grid-cols-2">{addresses.map(a => <article key={a.id} className="flex flex-col gap-5 rounded-lg p-6 ring ring-default">
      <div className="flex min-h-6 items-center justify-between gap-3 text-[15px] font-medium">
        <h3>{a.address1}</h3>{a.isDefault && <span className="rounded-full bg-elevated px-2.5 py-1 text-xs">{t('account.addresses.default')}</span>}
      </div>
      <address className="grow text-sm/[1.7] whitespace-pre-line text-muted not-italic">{a.formatted.join('\n')}</address>
      <div className="flex flex-wrap gap-4 text-sm font-medium">
        <button onClick={() => begin(a)} aria-label={t('account.addresses.editLabel',{address:a.address1})}>{t('account.addresses.edit')}</button>
        {!a.isDefault && <button disabled={loading} onClick={() => mutate(UpdateCustomerAddress, {addressId:a.id, defaultAddress:true}, 'updated')}>{t('account.addresses.setDefault')}</button>}
        <button aria-label={t('account.addresses.deleteLabel',{address:a.address1})} className="text-error" onClick={() => setDeleting(a.id)}>{t('account.addresses.delete')}</button>
      </div>
    </article>)}</div>}
    <Dialog.Root open={!!deleting} onOpenChange={open => { if (!open) setDeleting(undefined) }}>
      <Dialog.Portal><Dialog.Backdrop className="fixed inset-0 z-80 bg-black/40"/>
        <Dialog.Popup className={cn(
          'fixed top-1/2 left-1/2 z-90 w-[min(26rem,90vw)] -translate-1/2',
          'rounded-xl bg-white p-6 shadow-lg'
        )}>
          <Dialog.Title className="text-xl font-medium">{t('account.addresses.confirm.title')}</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-muted">{t('account.addresses.confirm.description')}</Dialog.Description>
          <div className="mt-6 flex justify-end gap-3">
            <Dialog.Close className="shop-button bg-elevated text-default">{t('account.cancel')}</Dialog.Close>
            <button className="shop-button bg-error" disabled={loading} onClick={async () => {
              const ok = await mutate(DeleteCustomerAddress,{addressId:deleting},'deleted')
              if (ok && editing?.id === deleting) setEditing(undefined)
              setDeleting(undefined)
            }}>{t('account.addresses.delete')}</button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  </section>
}
