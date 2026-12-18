export const PAGE_FRAGMENT = `#graphql
  fragment PageFields on Page {
    id
    title
    handle
    bodySummary
    seo {
      title
      description
    }
  }
`

export const PAGE_QUERY = `#graphql
  query FetchPage($handle: String!, $language: LanguageCode, $country: CountryCode)
  @inContext(language: $language, country: $country) {
    page(handle: $handle) {
      ...PageFields
    }
  }
`
