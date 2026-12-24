import { formatMoney } from '../lib/format'
import { useText } from '../lib/language'

/** "$48,500", in the tabular figures. */
export function Money({ value, className }: { value: number; className?: string }) {
  useText()
  return <span className={className ? `mono ${className}` : 'mono'}>{formatMoney(value)}</span>
}
