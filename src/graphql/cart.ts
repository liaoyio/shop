import { gql } from '@shopify/hydrogen'

// 商品折扣由购物车统一返回，所有购物车查询和变更都需要这个片段。
export const CART_FRAGMENT = gql(`#graphql
  fragment CartFragment on Cart {
    discountAllocations {
      discountedAmount {
        amount
        currencyCode
      }
      ... on CartCodeDiscountAllocation {
        code
      }
      ... on CartAutomaticDiscountAllocation {
        title
      }
      ... on CartCustomDiscountAllocation {
        title
      }
    }
  }
`)
