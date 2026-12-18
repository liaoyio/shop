export const ADDRESS_FRAGMENT = `#graphql
  fragment AddressFields on CustomerAddress {
    id
    firstName
    lastName
    company
    address1
    address2
    city
    zip
    phoneNumber
    formatted
    countryCode
    zoneCode
  }
`

export const CUSTOMER_USER_ERRORS_FRAGMENT = `#graphql
  fragment CustomerUserErrorFields on UserErrorsCustomerUserErrors {
    code
    field
    message
  }
`

export const ADDRESS_USER_ERRORS_FRAGMENT = `#graphql
  fragment AddressUserErrorFields on UserErrorsCustomerAddressUserErrors {
    code
    field
    message
  }
`

export const CUSTOMER_FRAGMENT = `#graphql
  fragment CustomerFields on Customer {
    id
    firstName
    lastName
    emailAddress {
      emailAddress
    }
    phoneNumber {
      phoneNumber
    }
    defaultAddress {
      ...AddressFields
    }
  }
`

export const ORDER_FRAGMENT = `#graphql
  fragment OrderFields on Order {
    id
    name
    processedAt
    financialStatus
    statusPageUrl
    totalPrice {
      amount
      currencyCode
    }
    lineItems(first: 3) {
      edges {
        node {
          id
          title
          quantity
          image {
            url
            altText
          }
        }
      }
    }
  }
`

export const ORDER_DETAILS_FRAGMENT = `#graphql
  fragment OrderDetailsFields on Order {
    id
    name
    processedAt
    financialStatus
    fulfillmentStatus
    statusPageUrl
    subtotal {
      amount
      currencyCode
    }
    totalTax {
      amount
      currencyCode
    }
    totalShipping {
      amount
      currencyCode
    }
    totalPrice {
      amount
      currencyCode
    }
    shippingAddress {
      ...AddressFields
    }
    billingAddress {
      ...AddressFields
    }
    lineItems(first: 50) {
      edges {
        node {
          id
          title
          variantTitle
          quantity
          image {
            url
            altText
          }
          totalPrice {
            amount
            currencyCode
          }
        }
      }
    }
  }
`

export const UpdateCustomer = `#graphql
  mutation UpdateCustomer($input: CustomerUpdateInput!) {
    customerUpdate(input: $input) {
      customer {
        ...CustomerFields
      }
      userErrors {
        ...CustomerUserErrorFields
      }
    }
  }
`

export const CreateCustomerAddress = `#graphql
  mutation CreateCustomerAddress($address: CustomerAddressInput!, $defaultAddress: Boolean) {
    customerAddressCreate(address: $address, defaultAddress: $defaultAddress) {
      customerAddress {
        ...AddressFields
      }
      userErrors {
        ...AddressUserErrorFields
      }
    }
  }
`

export const UpdateCustomerAddress = `#graphql
  mutation UpdateCustomerAddress($addressId: ID!, $address: CustomerAddressInput, $defaultAddress: Boolean) {
    customerAddressUpdate(addressId: $addressId, address: $address, defaultAddress: $defaultAddress) {
      customerAddress {
        ...AddressFields
      }
      userErrors {
        ...AddressUserErrorFields
      }
    }
  }
`

export const DeleteCustomerAddress = `#graphql
  mutation DeleteCustomerAddress($addressId: ID!) {
    customerAddressDelete(addressId: $addressId) {
      deletedAddressId
      userErrors {
        ...AddressUserErrorFields
      }
    }
  }
`

export const FetchAccountCustomer = `#graphql
  query FetchAccountCustomer {
    customer {
      firstName
      lastName
    }
  }
`

export const FetchAccountAddresses = `#graphql
  query FetchAccountAddresses($first: Int) {
    customer {
      defaultAddress {
        id
      }
      addresses(first: $first) {
        edges {
          node {
            ...AddressFields
          }
        }
      }
    }
  }
`

export const FetchAccountOrder = `#graphql
  query FetchAccountOrder($id: ID!) {
    order(id: $id) {
      ...OrderDetailsFields
    }
  }
`

export const FetchAccountOrders = `#graphql
  query FetchAccountOrders($first: Int) {
    customer {
      orders(first: $first, sortKey: PROCESSED_AT, reverse: true) {
        edges {
          node {
            ...OrderFields
            fulfillmentStatus
          }
        }
      }
    }
  }
`

export const FetchAccountProfile = `#graphql
  query FetchAccountProfile {
    customer {
      ...CustomerFields
    }
  }
`
