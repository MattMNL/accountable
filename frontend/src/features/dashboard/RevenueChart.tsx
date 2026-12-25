import { useId, useState } from 'react'
import type { Month } from '../../api/types'
import { MiniTable, TableToggle } from '../../components/ChartPanel'
import { formatMoney, formatNumber } from '../../lib/format'
import { useText } from '../../lib/language'
import { ChartArea } from './ChartArea'
import { useMonthRows } from './chartRows'
import styles from './Dashboard.module.css'
import { RevenueLine } from './lazyCharts'
import { revenueSummary, totalWon } from './summaries'

/** Revenue won per month over the last 12 months (DASH-2), in the hero: a Sea Green line with a
 * 14% wash on Midnight, with its summary and "Show as table" on the left. */
export function RevenueChart({ months }: { months: Month[] }) {
  const t = useText()
  const [asTable, setAsTable] = useState(false)
  const titleId = useId()
  const rows = useMonthRows(months)
  const summary = revenueSummary(months)
  return (
    <div className={styles.revenue} role="group" aria-labelledby={titleId}>
      <div>
        <h2 id={titleId}>{t('revenue.title')}</h2>
        <p className={styles.heroHeadline}>{formatMoney(totalWon(months).value)}</p>
        <p className={styles.heroSummary}>{summary}</p>
        <TableToggle asTable={asTable} onToggle={() => setAsTable((shown) => !shown)} className={styles.heroToggle} />
      </div>
      <div className={styles.chartBox}>
        {asTable ? (
          <MiniTable
            onDark
            caption={t('revenue.perMonth')}
            columns={[
              { header: t('revenue.month') },
              { header: t('revenue.won'), numeric: true },
              { header: t('pages.deals'), numeric: true },
            ]}
            rows={rows.map((row) => [row.full, formatMoney(row.value), formatNumber(row.count)])}
          />
        ) : (
          <ChartArea>
            <RevenueLine rows={rows} summary={summary} />
          </ChartArea>
        )}
      </div>
    </div>
  )
}
