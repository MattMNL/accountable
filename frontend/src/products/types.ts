// The products' API types, written by hand to match backend/accountable/products/schemas.py.
import type { Ref, Stamped } from '../api/types'

export type Product = Stamped & {
  id: number
  name: string
  description: string | null
  /** Whole cents: $49.50 is 4950 (Decision 49). */
  unit_price_cents: number
  /** False once it's archived (detail 30). */
  is_active: boolean
}

/** A product the top bar's search found. */
export type ProductHit = Ref & { kind: 'product'; unit_price_cents: number }
