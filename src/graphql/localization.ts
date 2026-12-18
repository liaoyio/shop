export const AllLocalizations = `#graphql
  query AllLocalizations($language: LanguageCode, $country: CountryCode)
  @inContext(language: $language, country: $country) {
    localization {
      availableCountries {
        isoCode
        name
        currency {
          isoCode
          symbol
          name
        }
      }
    }
  }
`
