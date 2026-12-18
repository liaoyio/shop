import { redirect } from '@tanstack/react-router'
import type { Customer } from '@shopify/hydrogen/customer-account-api-types'
import {
  FetchAccountCustomer, FetchAccountProfile, FetchAccountAddresses, FetchAccountOrders, FetchAccountOrder
} from '@/graphql/customer'
import { accountEnabled, accountOrigin } from '@/lib/config'
import { customer } from '@/lib/shopify/customer'
import { missingResource } from '@/lib/not-found'
import { translator } from '@/i18n'
import type { LoaderContext } from '@/lib/shop'
import type { AddressesProps, OrderProps, ProfileProps } from '@/types/account'

export async function requireAccount({ origin, path, pathname, search, locale }: LoaderContext) {
  if (accountOrigin && accountOrigin !== origin) {
    throw redirect({ href: accountOrigin + path(pathname), reloadDocument: true })
  }
  if (!accountEnabled) throw await missingResource(locale)
  const session = await customer.session(locale)
  if (!session.isEnabled) throw await missingResource(locale)
  if (!session.isLoggedIn) {
    const returnTo = encodeURIComponent(path(pathname) + search)
    throw redirect({ href: '/account/login?return_to=' + returnTo, reloadDocument: true })
  }
}

async function request<T>(locale: string, query: string, variables?: Record<string, unknown>): Promise<T> {
  const { data, errors } = await customer.query(query, { locale, variables })
  if (errors?.length || !data) throw Error(translator(locale)('account.toast.error.get'))
  return data
}

function seo(locale: string, title: string, values?: { name: string }) {
  const t = translator(locale)
  return { title: t(title, values), description: t('account.description') }
}

export async function loadCustomerName(locale: string) {
  const { customer } = await request<{ customer: Pick<Customer, 'firstName' | 'lastName'> }>(locale, FetchAccountCustomer)
  return [customer.firstName, customer.lastName].filter(Boolean).join(' ')
}

export async function loadProfile(locale: string) {
  const { customer } = await request<ProfileProps>(locale, FetchAccountProfile)
  return { customer, seo: seo(locale, 'account.profile.title') }
}

export async function loadAddresses(locale: string) {
  const { customer } = await request<AddressesProps>(locale, FetchAccountAddresses, { first: 20 })
  return { customer, seo: seo(locale, 'account.addresses.title') }
}

export async function loadOrders(locale: string) {
  const { customer } = await request<{ customer: Pick<Customer, 'orders'> }>(locale, FetchAccountOrders, { first: 50 })
  return { orders: customer.orders.edges, seo: seo(locale, 'account.orders.title') }
}

export async function loadOrder(locale: string, id: string) {
  const { order } = await request<OrderProps>(locale, FetchAccountOrder, { id: 'gid://shopify/Order/' + id })
  if (!order) throw await missingResource(locale)
  return { order, seo: seo(locale, 'account.orders.detail.title', { name: order.name }) }
}
