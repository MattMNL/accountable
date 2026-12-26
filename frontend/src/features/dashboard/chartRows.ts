import { useMemo } from 'react'
import type { TooltipContentProps, TooltipValueType } from 'recharts'
import type { Month } from '../../api/types'
import { formatMonth, formatMonthAndYear } from '../../lib/dates'
import { useLanguage } from '../../lib/language'
import { useIsLargeText, useIsUprightPhone } from '../../lib/screen'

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

/** The months a chart names along the bottom, counted back from the newest: all of them, every third on an upright
 * phone, or every sixth with large text. */
export function useMonthTicks(rows: readonly MonthRow[]): string[] {
  const isUpright = useIsUprightPhone()
  const isLargeText = useIsLargeText()
  const step = isLargeText ? 6 : isUpright ? 3 : 1
  return rows.filter((_row, index) => (rows.length - 1 - index) % step === 0).map((row) => row.label)
}
