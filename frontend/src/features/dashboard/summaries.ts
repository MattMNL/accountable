// Each chart's one-line summary in the chosen language (A11Y-6), the funnel's share of value won, and how this month's
// wins compare with last month's (Decision 20). Months are the API's "2026-12" strings.

import type { FunnelStep, Month, StageTotals } from '../../api/types'
import { formatMonth } from '../../lib/dates'
import { formatCount, formatMoney, formatPercent } from '../../lib/format'
import { t } from '../../lib/language'
import { stageName } from '../../lib/meta'

/** part / whole as a whole percentage, rounded half up as the server rounds it, or null when
 * whole is 0. */
export function sharePercent(part: number, whole: number): number | null {
  if (whole <= 0) return null
  return Math.floor((part * 200 + whole) / (2 * whole))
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
  if (value === 0) return t('revenue.none')
  const low = extreme(months, 'low', (m) => m.value)
  const high = extreme(months, 'high', (m) => m.value)
  const deals = formatCount(count, 'deal')
  if (low.value === high.value) return t('revenue.same', { count, deals, value: formatMoney(high.value) })
  return t('revenue.range', {
    count,
    deals,
    low: formatMoney(low.value),
    lowMonth: monthName(low),
    high: formatMoney(high.value),
    highMonth: monthName(high),
  })
}

/** "The most were won in June and December, 3 in each." */
export function dealsWonSummary(months: Month[]): string {
  if (totalWon(months).count === 0) return t('dealsWon.none')
  const top = Math.max(...months.map((m) => m.count))
  const deals = formatCount(top, 'deal')
  const [first, second, third, ...more] = months.filter((m) => m.count === top).map(monthName)
  if (!first || more.length > 0) return t('dealsWon.even', { deals })
  if (!second) return t('dealsWon.busiestOne', { first, deals })
  if (!third) return t('dealsWon.busiestTwo', { first, second, each: top })
  return t('dealsWon.busiestThree', { first, second, third, each: top })
}

/** The months whose bars carry a label: the busiest ones, unless nothing was won. */
export function busiestMonths(months: Month[]): Set<string> {
  const top = Math.max(0, ...months.map((m) => m.count))
  return new Set(top === 0 ? [] : months.filter((m) => m.count === top).map((m) => m.month))
}

/** "Proposal holds the most open value: $367,000 from 8 deals." */
export function stagesSummary(stages: StageTotals[]): string {
  const open = stages.reduce((sum, s) => sum + s.count, 0)
  if (open === 0) return t('byStage.none')
  const top = stages.reduce((best, s) => (s.value > best.value ? s : best))
  return t('byStage.summary', { stage: stageName(top.stage), value: formatMoney(top.value), deals: formatCount(top.count, 'deal') })
}

/** "23% of value won", or null when nothing was added. */
export function funnelHeadline(funnel: FunnelStep[]): string | null {
  const share = sharePercent(funnel[funnel.length - 1]?.value ?? 0, funnel[0]?.value ?? 0)
  return share === null ? null : t('funnel.headline', { percent: formatPercent(share) })
}

/** "$566,000 of the $2,486,000 added reached Won." */
export function funnelSummary(funnel: FunnelStep[]): string {
  const added = funnel[0]
  const won = funnel[funnel.length - 1]
  if (!added || !won || added.count === 0) return t('funnel.none')
  return t('funnel.summary', { won: formatMoney(won.value), added: formatMoney(added.value) })
}

/** How this month's wins compare with last month's, and by what share: `none` when last month won nothing. */
export type Comparison = { direction: 'up' | 'down' | 'same' | 'none'; percent: number }

/** Up or down on last month, the same, or nothing to compare with (Decision 20). The hero puts it into words. */
export function wonComparison(thisMonth: number, lastMonth: number): Comparison {
  if (lastMonth <= 0) return { direction: 'none', percent: 0 }
  const percent = sharePercent(Math.abs(thisMonth - lastMonth), lastMonth) ?? 0
  if (thisMonth === lastMonth) return { direction: 'same', percent }
  return { direction: thisMonth > lastMonth ? 'up' : 'down', percent }
}
