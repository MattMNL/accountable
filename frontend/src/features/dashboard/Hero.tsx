import { TrendingDown, TrendingUp } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Dashboard } from '../../api/types'
import { OverduePill } from '../../components/Pill'
import { formatMonth } from '../../lib/dates'
import { formatCount, formatMoney, formatNumber } from '../../lib/format'
import styles from './Dashboard.module.css'
import type { FollowUpCounts } from './marks'
import { RevenueChart } from './RevenueChart'
import { wonComparison, type Comparison } from './summaries'

function Figure({ label, value, foot }: { label: string; value: ReactNode; foot: ReactNode }) {
  return (
    <div className={styles.figure}>
      <dt>{label}</dt>
      <dd className={styles.figureValue}>{value}</dd>
      <dd className={styles.figureFoot}>{foot}</dd>
    </div>
  )
}

function ComparisonText({ comparison }: { comparison: Comparison }) {
  if (!comparison.lead) return <>{comparison.tail}</>
  const Icon = comparison.direction === 'up' ? TrendingUp : TrendingDown
  return (
    <>
      <span className={comparison.direction === 'up' ? styles.up : styles.down}>
        <Icon size={13} aria-hidden="true" />
        {comparison.lead}
      </span>{' '}
      {comparison.tail}
    </>
  )
}

/** The Midnight hero: the four figures (DASH-1), then revenue won (DASH-2). */
export function Hero({ data, counts }: { data: Dashboard; counts: FollowUpCounts }) {
  const figures = data.figures
  const lastMonth = data.months[data.months.length - 2]
  const comparison = wonComparison(
    figures.won_this_month_value,
    figures.won_last_month_value,
    lastMonth ? formatMonth(lastMonth.month, 'long') : 'last month',
  )
  return (
    <section className={styles.hero} aria-label="Key figures and revenue won">
      <dl className={styles.figures}>
        <Figure label="Open pipeline" value={formatMoney(figures.open_value)} foot={formatCount(figures.open_count, 'open deal')} />
        <Figure label="Expected revenue" value={formatMoney(figures.expected)} foot="Value × probability of close" />
        <Figure
          label="Won this month"
          value={formatMoney(figures.won_this_month_value)}
          foot={
            <>
              {formatCount(figures.won_this_month_count, 'deal')} · <ComparisonText comparison={comparison} />
            </>
          }
        />
        <Figure
          label="Follow-ups"
          value={
            <>
              {formatNumber(counts.overdue)}
              {counts.overdue > 0 ? <OverduePill /> : <span className={styles.figureWord}>overdue</span>}
            </>
          }
          foot={`${formatNumber(counts.due)} due in the next 7 days`}
        />
      </dl>
      <div className={styles.rule} />
      <RevenueChart months={data.months} />
    </section>
  )
}
