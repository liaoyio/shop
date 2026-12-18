import { createProductComponents } from '@shopify/hydrogen/react'
import type { FormProduct } from '@/types/product'

export const { ProductProvider, useProduct, useProductForm } = createProductComponents<FormProduct>()
