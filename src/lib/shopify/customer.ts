import { customerSession, queryCustomer, type ShopQuery } from './functions'

type QueryOptions = Pick<ShopQuery, 'variables'> & { locale: string }

export const customer = {
  session: (locale: string, signal?: AbortSignal) => customerSession({ data: locale, signal }),
  query: (query: string, options: QueryOptions) => queryCustomer({ data: { query, ...options } })
}
