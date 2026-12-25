import type { Month } from '../../api/types'
import { ChartPanel, MiniTable } from '../../components/ChartPanel'
import { formatCount, formatMoney, formatNumber } from '../../lib/format'
import { useText } from '../../lib/language'
import { ChartArea } from './ChartArea'
import { useMonthRows } from './chartRows'
import { DealsWonBars } from './lazyCharts'
import { dealsWonSummary, totalWon } from './summaries'

/** Deals won per month over the last 12 months (DASH-3): bars 62% of their month's slot and at
 * most 24 px wide, with 4 px rounded tops, and labels on the busiest months. */
export function DealsWonChart({ months, className }: { months: Month[]; className?: string }) {
  const t = useText()
  const rows = useMonthRows(months)
  const summary = dealsWonSummary(months)
  return (
    <ChartPanel
      title={t('dealsWon.title')}
      headline={formatCount(totalWon(months).count, 'deal')}
      summary={summary}
      className={className}
      chart={
        <ChartArea>
          <DealsWonBars rows={rows} summary={summary} />
        </ChartArea>
      }
      table={
        <MiniTable
          caption={t('dealsWon.perMonth')}
          columns={[
            { header: t('revenue.month') },
            { header: t('dealsWon.won'), numeric: true },
            { header: t('revenue.won'), numeric: true },
          ]}
          rows={rows.map((row) => [row.full, formatNumber(row.count), formatMoney(row.value)])}
        />
      }
    />
  )
}
