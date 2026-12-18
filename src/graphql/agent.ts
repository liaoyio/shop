export const AGENT_PRODUCT_LIST_FRAGMENT = `#graphql
  fragment AgentProductListFields on Product {
    handle
    title
    availableForSale
    priceRange {
      minVariantPrice {
        amount
        currencyCode
      }
      maxVariantPrice {
        amount
        currencyCode
      }
    }
  }
`

export const AgentDiscountedProducts = `#graphql
  query AgentDiscountedProducts($language: LanguageCode, $country: CountryCode)
  @inContext(language: $language, country: $country) {
    products(first: 250, sortKey: BEST_SELLING) {
      nodes {
        ...AgentProductListFields
        variants(first: 50) {
          nodes {
            availableForSale
            price {
              amount
              currencyCode
            }
            compareAtPrice {
              amount
              currencyCode
            }
          }
        }
      }
    }
  }
`
