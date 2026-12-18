export const ARTICLE_FRAGMENT = `#graphql
  fragment ArticleFields on Article {
    id
    title
    handle
    excerpt
    publishedAt
    seo {
      title
      description
    }
  }
`

export const BLOGS_QUERY = `#graphql
  query FetchBlogs($first: Int, $articles: Int, $language: LanguageCode, $country: CountryCode)
  @inContext(language: $language, country: $country) {
    blogs(first: $first) {
      nodes {
        id
        handle
        title
        articles(first: $articles) {
          pageInfo {
            hasNextPage
          }
          nodes {
            id
          }
        }
      }
    }
  }
`

export const BLOG_QUERY = `#graphql
  query FetchBlog(
    $handle: String!,
    $first: Int,
    $last: Int,
    $after: String,
    $before: String,
    $language: LanguageCode,
    $country: CountryCode
  )
  @inContext(language: $language, country: $country) {
    blog(handle: $handle) {
      id
      title
      seo {
        title
        description
      }
      articles(
        first: $first,
        last: $last,
        after: $after,
        before: $before,
        sortKey: PUBLISHED_AT,
        reverse: true
      ) {
        pageInfo {
          hasNextPage
          hasPreviousPage
          startCursor
          endCursor
        }
        nodes {
          id
          title
          handle
          excerpt
          publishedAt
          authorV2 {
            name
          }
        }
      }
    }
  }
`

export const BLOG_ARTICLE_QUERY = `#graphql
  query FetchBlogArticle($handle: String!, $article: String!, $language: LanguageCode, $country: CountryCode)
  @inContext(language: $language, country: $country) {
    blog(handle: $handle) {
      title
      articleByHandle(handle: $article) {
        ...ArticleFields
        authorV2 {
          name
        }
        image {
          url
          altText
          width
          height
        }
      }
      articles(first: 3, sortKey: PUBLISHED_AT, reverse: true) {
        nodes {
          id
          title
          handle
          excerpt
          publishedAt
        }
      }
    }
  }
`
