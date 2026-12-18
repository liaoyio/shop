export const POLICY_FRAGMENT = `#graphql
  fragment PolicyFields on ShopPolicy {
    id
    title
    handle
    body
  }
`

export const SHOP_POLICIES_FRAGMENT = `#graphql
  fragment ShopPoliciesFields on Shop {
    privacyPolicy {
      ...PolicyFields
    }
    refundPolicy {
      ...PolicyFields
    }
    shippingPolicy {
      ...PolicyFields
    }
    termsOfService {
      ...PolicyFields
    }
  }
`

export const POLICIES_QUERY = `#graphql
  query FetchPolicies($language: LanguageCode, $country: CountryCode)
  @inContext(language: $language, country: $country) {
    shop {
      privacyPolicy { id title handle }
      refundPolicy { id title handle }
      shippingPolicy { id title handle }
      termsOfService { id title handle }
    }
  }
`
