export const HOME_QUERY = `#graphql
  query FetchHome($language: LanguageCode, $country: CountryCode)
  @inContext(language: $language, country: $country) {

    collections(first: 12, sortKey: ID, reverse: true) {
      nodes {
        ...CollectionFields

        portraitImage: metafield(namespace: "custom", key: "portrait_image") {
          reference {
            ... on MediaImage {
              image {
                ...ImageFields
              }
            }
          }
        }
        products(first: 1) {
          nodes {
            handle
            title
            options(first: 3) {
              optionValues {
                name
              }
            }
          }
        }
      }
    }
    products(first: 4, sortKey: BEST_SELLING) {
      ...ProductConnectionFields
    }
  }
`
