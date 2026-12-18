import type { Customer, CustomerAddress, Order } from '@shopify/hydrogen/customer-account-api-types'

export interface CustomerSession {
  isEnabled: boolean
  isLoggedIn: boolean
  startedAt?: number
}

export interface MutationResult {
  customer?: Customer | null
  customerAddress?: CustomerAddress | null
  deletedAddressId?: string | null
  userErrors?: { message: string }[]
}

export interface FormProps {
  profile?: boolean
  initial: Partial<CustomerAddress> & { isDefault?: boolean }
  loading: boolean
  close(): void
  save(input: Record<string, unknown>): Promise<boolean>
}

export interface ProfileProps {
  customer: Pick<Customer, 'firstName' | 'lastName' | 'emailAddress' | 'phoneNumber' | 'defaultAddress'>
}

export interface AddressesProps {
  customer: Pick<Customer, 'addresses' | 'defaultAddress'>
}

export interface OrderProps {
  order: Pick<Order,
    | 'name' | 'processedAt' | 'statusPageUrl' | 'financialStatus' | 'fulfillmentStatus'
    | 'lineItems' | 'shippingAddress' | 'billingAddress'
    | 'subtotal' | 'totalShipping' | 'totalTax' | 'totalPrice'
  >
}
