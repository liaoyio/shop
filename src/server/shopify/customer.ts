import { createCustomerAccountClient, createCustomerSession, gql } from '@shopify/hydrogen/customer-account'
import { compose } from '@/graphql/compose'
import type { Bindings } from '@/server/context'
import type { CustomerSession } from '@/types/account'
import type { ShopQuery } from '@/lib/shopify/functions'
import { accountEnabled, mock } from '@/lib/config'
import { market } from './market'
import { getRequestContext, HttpError } from '@/server/request'
import { cookie, sessionManager } from './session'
import type { RequestStorefront } from './storefront'

type QueryOptions = Pick<ShopQuery, 'variables' | 'locale'>
let developmentSecret: string | undefined

export function createRequestCustomer(request: Request, env: Bindings, storefront: RequestStorefront, shared: boolean) {
  const clientId = env.PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID
  const enabled = !mock && accountEnabled && !!clientId
  const hasSession = enabled && !shared && !!cookie(request, '__Host-session')
  const clients = new Map<string, ReturnType<typeof createClient>>()
  let pending: ReturnType<typeof initAccount> | undefined
  let token: Promise<string | null | undefined> | undefined

  async function initAccount() {
    if (shared || !enabled || !clientId) throw new HttpError(404, 'Customer accounts disabled')
    const shopId = (env.PUBLIC_SHOP_ID || (await storefront.shopInfo())?.shop.id || '').split('/').pop()
    const customerSession = createCustomerSession({ shopId, customerAccountApiClientId: clientId })
    const password = env.SESSION_SECRET || (import.meta.env.DEV ? (developmentSecret ??= crypto.randomUUID()) : '')
    const manager = await sessionManager(request, password)
    return { shopId, customerSession, manager }
  }

  function account() {
    return pending ??= initAccount()
  }

  async function session(locale = storefront.locale): Promise<CustomerSession> {
    market(locale)
    if (!hasSession) return { isLoggedIn: false, isEnabled: enabled }
    const { manager, customerSession } = await account()
    const { requestContext } = await storefront.client(locale)
    const isLoggedIn = await customerSession.isLoggedIn(manager, requestContext)
    // 另一个标签页可能已退出并换了账户。只传登录时间，保留会话 ID 和令牌在服务端。
    return { isLoggedIn, isEnabled: enabled, ...(isLoggedIn && { startedAt: manager.startedAt }) }
  }

  async function accessToken(locale = storefront.locale) {
    market(locale)
    if (!enabled || shared) throw new HttpError(404, 'Not found')
    if (!hasSession) throw new HttpError(401, 'Unauthorized')
    const { manager, customerSession } = await account()
    const { requestContext } = await storefront.client(locale)
    // 同一会话内并行查询只刷新一次，不能把刷新结果留给下一个请求。
    token ??= customerSession.getOrRefreshAccessToken(manager, requestContext)
    const value = await token
    if (!value) throw new HttpError(401, 'Unauthorized')
    return value
  }

  async function createClient(locale: string) {
    const { shopId } = await account()
    const { requestContext } = await storefront.client(locale)
    return createCustomerAccountClient({ shopId, requestContext, customerApiVersion: '2026-10' })
  }

  async function query(source: string, { variables, locale = storefront.locale }: QueryOptions = {}) {
    const auth = await accessToken(locale)
    if (!clients.has(locale)) clients.set(locale, createClient(locale))
    const client = await clients.get(locale)!
    const { data, errors } = await client.graphql(gql(compose(source)), { variables, accessToken: auth } as any)
    return { data: data as any, ...(errors?.length && { errors }) }
  }

  function forMarket(locale: string) {
    market(locale)
    return {
      query: (source: string, options?: Pick<QueryOptions, 'variables'>) => query(source, { ...options, locale }),
      session: () => session(locale)
    }
  }

  async function commit(headers: Headers) {
    const auth = await pending?.catch(() => undefined)
    const session = await auth?.manager.commit()
    if (session) headers.append('set-cookie', session['set-cookie'])
  }

  return { enabled, hasSession, session, query, forMarket, account, accessToken, commit }
}

export const customer = {
  session: (locale?: string) => getRequestContext().customer.session(locale),
  query: (source: string, options?: QueryOptions) => getRequestContext().customer.query(source, options),
  forMarket: (locale: string) => getRequestContext().customer.forMarket(locale),
}
