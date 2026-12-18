import { useRouter } from '@tanstack/react-router'
import { cn } from 'cn'
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { countryCodes, customerAddressInputSchema, customerUpdateInputSchema } from './schema'
import { useShop } from '@/hooks/shop'
import { useTool } from '@/hooks/tools'
import { customer } from '@/lib/shopify/customer'
import type { FormProps, MutationResult } from '@/types/account'

const profileKeys = ['firstName', 'lastName'] as const
const addressKeys = [...profileKeys, 'company', 'address1', 'address2', 'city', 'zip', 'countryCode', 'zoneCode', 'phoneNumber'] as const
const label: Record<string,string> = { countryCode: 'country', zoneCode: 'zone', phoneNumber: 'phone' }
export const emptyToolSchema = { type: 'object', properties: {} }

export function useMutation(section: string) {
  const { locale, t } = useShop()
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  async function mutate(query: string, variables: Record<string,unknown>, action: string) {
    if (loading) return false
    setLoading(true)
    setMessage('')
    setError('')
    try {
      const { data, errors } = await customer.query(query, { locale, variables })
      const result = Object.values<MutationResult | null>(data ?? {})[0]
      const issue = result?.userErrors?.[0]
      if (errors?.length || issue || !(result?.customer || result?.customerAddress || result?.deletedAddressId)) {
        setError(issue?.message || t('account.' + section + '.toast.error'))
        return false
      }
      await router.invalidate()
      setMessage(t('account.' + section + '.toast.' + action))
      return true
    } catch {
      setError(t('account.' + section + '.toast.error'))
      return false
    } finally { setLoading(false) }
  }
  const feedback = error ? <p role="alert" className="my-5 text-sm text-error">{error} {t('account.toast.error.tryAgain')}</p> :
    message && <p role="status" className={cn(
      'my-5 flex items-center gap-2 text-sm text-toned',
      'before:size-1.5 before:rounded-full before:bg-success'
    )}>{message}</p>
  return { loading, mutate, feedback, clear: () => { setMessage(''); setError('') } }
}

export function Form({ profile = false, initial, close, save, loading }: FormProps) {
  const { t, country, locale } = useShop()
  const keys = profile ? profileKeys : addressKeys
  const [values, setValues] = useState<Record<string,string>>(() =>
    Object.fromEntries(keys.map(key => [key, initial[key] ?? (key === 'countryCode' ? country : '')])))
  const [isDefault, setDefault] = useState(!!initial.isDefault)
  const [errors, setErrors] = useState<string[]>([])
  const ref = useRef<HTMLFormElement>(null)
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    ref.current?.querySelector('input')?.focus({ preventScroll:true })
  }, [])
  const fields = Object.fromEntries(keys.map(key => [key,{ type:'string' }]))
  useTool(profile ? 'save_profile' : 'save_address', 'Fill the open form. The customer must review and save the changes.', {
    type: 'object', properties: profile ? fields : { ...fields, defaultAddress: { type:'boolean' } }
  }, args => {
    setValues(old => ({ ...old, ...Object.fromEntries(keys.filter(k => typeof args[k] === 'string').map(k => [k,args[k]])) }))
    if (typeof args.defaultAddress === 'boolean') setDefault(args.defaultAddress)
    return 'Filled in the form. Wait for the customer to review it and press Save.'
  })
  async function submit(event: FormEvent) {
    event.preventDefault()
    const result = (profile ? customerUpdateInputSchema : customerAddressInputSchema).safeParse(values)
    if (!result.success) {
      setErrors(result.error.issues.map(issue => String(issue.path[0])))
      return
    }
    const payload = profile ? { input: result.data } : {
      address: result.data, ...(initial.id && { addressId: initial.id }), ...(isDefault && { defaultAddress:true })
    }
    if (await save(payload)) close()
  }
  const countries = useMemo(() => {
    if (profile) return []
    const names = new Intl.DisplayNames(locale, { type: 'region' })
    return countryCodes.map(code => [code, names.of(code) ?? code])
      .sort((a, b) => a[1].localeCompare(b[1], locale))
      .map(([code, name]) => <option key={code} value={code}>{name}</option>)
  }, [profile, locale])

  return <form ref={ref} onSubmit={submit} className={cn(
    profile ? 'border-t border-default pt-6' : 'mb-8 scroll-mt-24 rounded-lg p-6 ring ring-default sm:p-8'
  )}>
    {!profile && <h3 className="mb-6 text-xl font-medium">{t(initial.id ? 'account.addresses.edit' : 'account.addresses.add')}</h3>}
    <div className="grid gap-x-4 gap-y-5 md:grid-cols-2">
      {keys.map(key => {
        const props = {
          name: key, value: values[key],
          onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
            const value = event.target.value
            setValues(old => ({ ...old, [key]: value }))
          }
        }
        return <label key={key} className={cn(
          'text-sm font-medium',
          ['company', 'address1', 'address2'].includes(key) && 'md:col-span-2'
        )}>
          {t(profile ? 'account.profile.' + key : 'account.addresses.fields.' + (label[key] || key))}
          {key === 'countryCode' ? <select {...props} className="shop-field mt-1.5 font-normal">{countries}</select>
            : <input {...props} className="shop-field mt-1.5 font-normal"
              required={['city','address1'].includes(key)} maxLength={['zoneCode','zip','phoneNumber'].includes(key) ? 32 : 255}
              placeholder={key === 'zoneCode' ? t('account.addresses.fields.zoneHint') : undefined}/>}
          {errors.includes(key) && <span className="text-error">{t('account.addresses.fields.required')}</span>}
        </label>
      })}
      {!profile && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={isDefault} disabled={initial.isDefault} onChange={e => setDefault(e.target.checked)}/>{t('account.addresses.setDefault')}</label>}
    </div>
    <div className={cn('mt-7 flex flex-wrap gap-3', !profile && 'flex-row-reverse')}>
      <button disabled={loading} className="shop-button min-w-40">{t(profile ? 'account.profile.save' : 'account.addresses.save')}</button>
      <button type="button" className="shop-button min-w-30 bg-elevated text-default" onClick={close}>{t('account.cancel')}</button>
    </div>
  </form>
}
