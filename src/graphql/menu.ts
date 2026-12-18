export const MENU_ITEM_FRAGMENT = `#graphql
  fragment MenuItemFields on MenuItem {
    title
    url
    resource {
      __typename
      ...on Collection {
        handle
      }
      ...on Product {
        handle
      }
      ...on Blog {
        handle
      }
      ...on Page {
        handle
      }
      ...on Article {
        handle
        blog {
          handle
        }
      }
    }
  }
`

export const GetNavigation = `#graphql
  query GetNavigation($handle: String!, $language: LanguageCode, $country: CountryCode)
  @inContext(language: $language, country: $country) {
    shop {
      primaryDomain {
        host
      }
    }
    menu(handle: $handle) {
      items {
        ...MenuItemFields
        items {
          ...MenuItemFields
          items {
            ...MenuItemFields
          }
        }
      }
    }
  }
`

export const MEGA_MENU_PRODUCTS_QUERY = `#graphql
  query MegaMenuProducts($handle: String!, $all: Boolean!, $language: LanguageCode, $country: CountryCode)
  @inContext(language: $language, country: $country) {
    collection(handle: $handle) @skip(if: $all) {
      title
      products(first: 6) {
        nodes {
          ...MegaMenuProductFields
        }
      }
    }
    products(first: 6, sortKey: BEST_SELLING) @include(if: $all) {
      nodes {
        ...MegaMenuProductFields
      }
    }
    collections(first: 12) {
      nodes {
        handle
        title
      }
    }
  }

  fragment MegaMenuProductFields on Product {
    id
    handle
    title
    images(first: 2) {
      edges {
        node {
          id
          ...ImageFields
        }
      }
    }
    options(first: 250) {
      optionValues {
        variant: firstSelectableVariant {
          image {
            id
          }
        }
      }
    }
    priceRange {
      minVariantPrice {
        ...PriceFields
      }
      maxVariantPrice {
        ...PriceFields
      }
    }
  }
`

export const MEGA_MENU_COLLECTIONS_QUERY = `#graphql
  query MegaMenuCollections($language: LanguageCode, $country: CountryCode)
  @inContext(language: $language, country: $country) {
    collections(first: 12) {
      nodes {
        id
        handle
        title
        image {
          ...ImageFields
        }
      }
    }
  }
`

export const MEGA_MENU_ARTICLES_QUERY = `#graphql
  query MegaMenuArticles($handle: String!, $language: LanguageCode, $country: CountryCode)
  @inContext(language: $language, country: $country) {
    blog(handle: $handle) {
      articles(first: 3, sortKey: PUBLISHED_AT, reverse: true) {
        nodes {
          id
          handle
          title
          excerpt
          publishedAt
        }
      }
    }
  }
`
