import { formatMoney } from '../lib/format'

/** "$48,500", in the tabular figures. */
export function Money({ value, className }: { value: number; className?: string }) {
  return <span className={className ? `mono ${className}` : 'mono'}>{formatMoney(value)}</span>
}
