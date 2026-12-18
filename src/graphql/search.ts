// 搜索结果使用方形缩略图，优先取集合的竖版封面，减少横图裁切。
export const PREDICTIVE_SEARCH_COLLECTION_FRAGMENT = `#graphql
  fragment PredictiveSearchCollectionFragment on Collection {
    portraitImage: metafield(namespace: "custom", key: "portrait_image") {
      reference {
        ... on MediaImage {
          image {
            url
            altText
          }
        }
      }
    }
  }
`

export const SEARCH_RESULTS_QUERY = `#graphql
  query FetchSearchResults(
    $term: String!,
    $first: Int,
    $last: Int,
    $after: String,
    $before: String,
    $sortKey: SearchSortKeys,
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
    search(
      query: $term,
      types: [PRODUCT],
      first: $first,
      last: $last,
      after: $after,
      before: $before,
      sortKey: $sortKey,
      reverse: $reverse,
      productFilters: $filters
    ) {
      totalCount
      productFilters {
        ...FilterFields
      }
      pageInfo {
        hasNextPage
        hasPreviousPage
        startCursor
        endCursor
      }
      nodes {
        __typename
        ... on Product {
          ...ProductFields
        }
      }
    }
  }
`

export const SEARCH_SUGGESTIONS_QUERY = `#graphql
  query FetchSearchSuggestions($language: LanguageCode, $country: CountryCode)
  @inContext(language: $language, country: $country) {
    products(first: 4, sortKey: BEST_SELLING) {
      nodes {
        handle
        title
        selectedOrFirstAvailableVariant {
          image {
            ...ImageFields
          }
          price {
            ...PriceFields
          }
        }
      }
    }
    collections(first: 5) {
      nodes {
        handle
        title
        image {
          ...ImageFields
        }

        portraitImage: metafield(namespace: "custom", key: "portrait_image") {
          reference {
            ... on MediaImage {
              image {
                ...ImageFields
              }
            }
          }
        }
      }
    }
    articles(first: 3, sortKey: PUBLISHED_AT, reverse: true) {
      nodes {
        handle
        title
        blog {
          handle
        }
        image {
          ...ImageFields
        }
      }
    }
  }
`
