export const COLLECTION_FRAGMENT = `#graphql
  fragment CollectionFields on Collection {
    id
    title
    handle
    description
    image {
      ...ImageFields
    }
    seo {
      description
      title
    }
  }
`

export const STORE_COLLECTIONS_QUERY = `#graphql
  query FetchStoreCollections($language: LanguageCode, $country: CountryCode)
  @inContext(language: $language, country: $country) {
    collections(first: 50) {
      nodes {
        handle
        title
      }
    }
  }
`

export const COLLECTION_QUERY = `#graphql
  query FetchCollection(
    $handle: String!,
    $first: Int,
    $last: Int,
    $after: String,
    $before: String,
    $sortKey: ProductCollectionSortKeys,
    $reverse: Boolean,
    $filters: [ProductFilter!],
    $language: LanguageCode,
    $country: CountryCode
  )
  @inContext(language: $language, country: $country) {
    localization {
      country {
        currency {
          isoCode
        }
      }
    }
    collection(handle: $handle) {
      ...CollectionFields
      products(
        first: $first,
        last: $last,
        after: $after,
        before: $before,
        sortKey: $sortKey,
        reverse: $reverse,
        filters: $filters
      ) {
        ...ProductConnectionFields
        edges {
          node {
            tags
          }
        }
        filters {
          ...FilterFields
        }
      }
    }
  }
`

export const ALL_PRODUCTS_QUERY = `#graphql
  query FetchAllProducts(
    $first: Int,
    $last: Int,
    $after: String,
    $before: String,
    $sortKey: ProductSortKeys,
    $reverse: Boolean,
    $language: LanguageCode,
    $country: CountryCode
  )
  @inContext(language: $language, country: $country) {
    products(
      first: $first,
      last: $last,
      after: $after,
      before: $before,
      sortKey: $sortKey,
      reverse: $reverse
    ) {
      ...ProductConnectionFields
    }
  }
`

export const DEPARTMENT_FILTERS_QUERY = `#graphql
  query FetchDepartmentFilters($handle: String!, $language: LanguageCode, $country: CountryCode)
  @inContext(language: $language, country: $country) {
    collection(handle: $handle) {
      products(first: 1) {
        filters {
          id
          values {
            input
          }
        }
      }
    }
  }
`

export const DEPARTMENT_TAGS_QUERY = `#graphql
  query FetchDepartmentTags($handle: String!, $language: LanguageCode, $country: CountryCode)
  @inContext(language: $language, country: $country) {
    collection(handle: $handle) {
      products(first: 250) {
        nodes {
          tags
        }
      }
    }
  }
`
