// Each chart's one-line summary (A11Y-6), the funnel's share of value won, and how this month's
// wins compare with last month's (Decision 20). Months are the API's "2026-12" strings.

import type { FunnelStep, Month, StageTotals } from '../../api/types'
import { formatMonth } from '../../lib/dates'
import { formatCount, formatMoney } from '../../lib/format'
import { stageName } from '../../lib/meta'

/** part / whole as a whole percentage, rounded half up as the server rounds it, or null when
 * whole is 0. */
export function sharePercent(part: number, whole: number): number | null {
  if (whole <= 0) return null
  return Math.floor((part * 200 + whole) / (2 * whole))
}

/** "June", "June and December", "June, August and December" */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

function monthName(month: Month): string {
  return formatMonth(month.month, 'long')
}

/** The first month with the lowest or highest value. */
function extreme(months: Month[], pick: 'low' | 'high', measure: (m: Month) => number): Month {
  return months.reduce((best, month) => {
    const better = pick === 'low' ? measure(month) < measure(best) : measure(month) > measure(best)
    return better ? month : best
  })
}

export function totalWon(months: Month[]): { value: number; count: number } {
  return months.reduce((sum, m) => ({ value: sum.value + m.value, count: sum.count + m.count }), { value: 0, count: 0 })
}

/** "22 deals won. Revenue ranged from $12,000 in July to $91,000 in December." */
export function revenueSummary(months: Month[]): string {
  const { value, count } = totalWon(months)
  if (value === 0) return 'Nothing won in the last 12 months.'
  const low = extreme(months, 'low', (m) => m.value)
  const high = extreme(months, 'high', (m) => m.value)
  const won = `${formatCount(count, 'deal')} won.`
  if (low.value === high.value) return `${won} Revenue was ${formatMoney(high.value)} in every month.`
  return `${won} Revenue ranged from ${formatMoney(low.value)} in ${monthName(low)} to ${formatMoney(high.value)} in ${monthName(high)}.`
}

/** "The most were won in June and December, 3 in each." */
export function dealsWonSummary(months: Month[]): string {
  if (totalWon(months).count === 0) return 'No deals won in the last 12 months.'
  const top = Math.max(...months.map((m) => m.count))
  const busiest = months.filter((m) => m.count === top).map(monthName)
  if (busiest.length === 1) return `The most were won in ${busiest[0]}: ${formatCount(top, 'deal')}.`
  if (busiest.length <= 3) return `The most were won in ${joinNames(busiest)}, ${top} in each.`
  return `No month had more than ${formatCount(top, 'deal')}.`
}

/** The months whose bars carry a label: the busiest ones, unless nothing was won. */
export function busiestMonths(months: Month[]): Set<string> {
  const top = Math.max(0, ...months.map((m) => m.count))
  return new Set(top === 0 ? [] : months.filter((m) => m.count === top).map((m) => m.month))
}

/** "Proposal holds the most open value: $367,000 from 8 deals." */
export function stagesSummary(stages: StageTotals[]): string {
  const open = stages.reduce((sum, s) => sum + s.count, 0)
  if (open === 0) return 'No open deals.'
  const top = stages.reduce((best, s) => (s.value > best.value ? s : best))
  return `${stageName(top.stage)} holds the most open value: ${formatMoney(top.value)} from ${formatCount(top.count, 'deal')}.`
}

/** "23% of value won", or null when nothing was added. */
export function funnelHeadline(funnel: FunnelStep[]): string | null {
  const share = sharePercent(funnel[funnel.length - 1]?.value ?? 0, funnel[0]?.value ?? 0)
  return share === null ? null : `${share}% of value won`
}

/** "$566,000 of the $2,486,000 added reached Won." */
export function funnelSummary(funnel: FunnelStep[]): string {
  const added = funnel[0]
  const won = funnel[funnel.length - 1]
  if (!added || !won || added.count === 0) return 'No deals added in the last 12 months.'
  return `${formatMoney(won.value)} of the ${formatMoney(added.value)} added reached Won.`
}

/** "82% carried on", between a funnel's bars. */
export function carriedOn(step: FunnelStep): string | null {
  return step.carried === null ? null : `${step.carried}% carried on`
}

export type Comparison = {
  direction: 'up' | 'down' | 'same' | 'none'
  /** The part in colour, such as "Up 14%". */
  lead: string
  /** The rest, such as "on November". */
  tail: string
  text: string
}

/** "Up 14% on November", "Down 12% on November", or "Nothing won in November" (Decision 20). */
export function wonComparison(thisMonth: number, lastMonth: number, lastMonthName: string): Comparison {
  const make = (direction: Comparison['direction'], lead: string, tail: string): Comparison => ({
    direction,
    lead,
    tail,
    text: lead ? `${lead} ${tail}` : tail,
  })
  if (lastMonth <= 0) return make('none', '', `Nothing won in ${lastMonthName}`)
  if (thisMonth === lastMonth) return make('same', '', `Same as ${lastMonthName}`)
  const change = sharePercent(Math.abs(thisMonth - lastMonth), lastMonth) ?? 0
  return thisMonth > lastMonth ? make('up', `Up ${change}%`, `on ${lastMonthName}`) : make('down', `Down ${change}%`, `on ${lastMonthName}`)
}
