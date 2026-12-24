import { useMemo } from 'react'
import type { TooltipContentProps, TooltipValueType } from 'recharts'
import type { Month } from '../../api/types'
import { formatMonth, formatMonthAndYear } from '../../lib/dates'
import { useLanguage } from '../../lib/language'

export type MonthRow = Month & {
  /** "Jan", on the axis */
  label: string
  /** "January 2026", in tooltips and tables */
  full: string
}

/** A chart's rows: its months with their names in the chosen language. */
export function useMonthRows(months: Month[]): MonthRow[] {
  const { language } = useLanguage()
  const { rows } = useMemo(
    () => ({ language, rows: months.map((m) => ({ ...m, label: formatMonth(m.month), full: formatMonthAndYear(m.month) })) }),
    [months, language],
  )
  return rows
}

/** The row under a Recharts tooltip. */
export function tipRow<Row>(active: boolean | undefined, payload: ReadonlyArray<{ payload?: unknown }> | undefined): Row | null {
  return active && payload?.length ? ((payload[0]?.payload as Row | undefined) ?? null) : null
}

/** What Recharts passes a tooltip of ours. */
export type TipProps = TooltipContentProps<TooltipValueType, string | number>

/** The months a chart names along the bottom: all of them, or on an upright phone every third,
 * counted back from the newest. */
export function monthTicks(rows: readonly MonthRow[], everyThird: boolean): string[] {
  return rows.filter((_row, index) => !everyThird || (rows.length - 1 - index) % 3 === 0).map((row) => row.label)
}
