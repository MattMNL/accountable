import { z } from 'zod'
import { centsNumber, optionalText, requiredText } from '../lib/forms'
import { priceToEdit } from '../lib/format'
import type { Product } from './types'

/** The highest price, $1,000,000.00, in cents. */
const MAX_CENTS = 100_000_000

/** PROD-1: a name, a description, and a unit price typed the chosen language's way and sent in whole cents. */
export const productSchema = z.object({
  name: requiredText(120, 'enter_name'),
  description: optionalText(500),
  unit_price_cents: centsNumber(0, MAX_CENTS, 'enter_price'),
})

export type ProductInput = z.input<typeof productSchema>
export type ProductValues = z.output<typeof productSchema>

export const PRODUCT_FIELDS = ['name', 'description', 'unit_price_cents'] as const

export function productDefaults(product?: Product): ProductInput {
  return {
    name: product?.name ?? '',
    description: product?.description ?? '',
    unit_price_cents: product ? priceToEdit(product.unit_price_cents) : '',
  }
}
