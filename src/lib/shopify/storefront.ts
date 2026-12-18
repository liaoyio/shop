import { queryStorefront, type ShopQuery } from './functions'

type QueryOptions = Pick<ShopQuery, 'variables' | 'cache'> & { locale: string }

// 浏览器调用服务端函数时，RPC 地址不含目标市场，预加载也可能指向另一市场。
export const storefront = {
  async query(query: string, options: QueryOptions) {
    const response = await queryStorefront({ data: { query, ...options } })
    if (!response.data && response.errors?.length) throw Error(response.errors[0].message)
    return response
  }
}
