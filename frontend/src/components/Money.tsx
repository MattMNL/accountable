import { formatMoney, formatPrice } from '../lib/format'
import { useText } from '../lib/language'

/** "$48,500", in the tabular figures. */
export function Money({ value, className }: { value: number; className?: string }) {
  useText()
  return <span className={className ? `mono ${className}` : 'mono'}>{formatMoney(value)}</span>
}

/** "$49.50": a product's price, from its whole cents (Decision 49). */
export function Price({ cents, className }: { cents: number; className?: string }) {
  useText()
  return <span className={className ? `mono ${className}` : 'mono'}>{formatPrice(cents)}</span>
}
