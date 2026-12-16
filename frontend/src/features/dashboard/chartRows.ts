import type { TooltipContentProps, TooltipValueType } from 'recharts'
import type { Month } from '../../api/types'
import { formatMonth } from '../../lib/dates'

export type MonthRow = Month & {
  /** "Jan", on the axis */
  label: string
  /** "January 2026", in tooltips and tables */
  full: string
}

export function monthRows(months: Month[]): MonthRow[] {
  return months.map((m) => ({ ...m, label: formatMonth(m.month), full: `${formatMonth(m.month, 'long')} ${m.month.slice(0, 4)}` }))
}

/** The row under a Recharts tooltip. */
export function tipRow<Row>(active: boolean | undefined, payload: ReadonlyArray<{ payload?: unknown }> | undefined): Row | null {
  return active && payload?.length ? ((payload[0]?.payload as Row | undefined) ?? null) : null
}

/** What Recharts passes a tooltip of ours. */
export type TipProps = TooltipContentProps<TooltipValueType, string | number>
