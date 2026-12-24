import { TrendingDown, TrendingUp } from 'lucide-react'
import type { ReactNode } from 'react'
import { Trans } from 'react-i18next'
import type { Dashboard } from '../../api/types'
import { OverduePill } from '../../components/Pill'
import { formatMonth } from '../../lib/dates'
import { formatCount, formatMoney, formatNumber, formatPercent } from '../../lib/format'
import { useText } from '../../lib/language'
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

/** How this month compares with last month, such as "Up 14% on November" (Decision 20). */
function ComparisonText({ comparison: { direction, percent }, month }: { comparison: Comparison; month: string }) {
  const t = useText()
  if (direction === 'none' || direction === 'same') return <>{t(`figures.${direction}`, { month })}</>
  return (
    <Trans
      i18nKey={`figures.${direction}`}
      values={{ percent: formatPercent(percent), month }}
      components={{ change: <Change direction={direction} /> }}
    />
  )
}

/** The part in colour, such as "Up 14%", with its arrow. */
function Change({ direction, children }: { direction: 'up' | 'down'; children?: ReactNode }) {
  const Icon = direction === 'up' ? TrendingUp : TrendingDown
  return (
    <span className={direction === 'up' ? styles.up : styles.down}>
      <Icon size={13} aria-hidden="true" />
      {children}
    </span>
  )
}

/** The Midnight hero: the four figures (DASH-1), then revenue won (DASH-2). */
export function Hero({ data, counts }: { data: Dashboard; counts: FollowUpCounts }) {
  const t = useText()
  const figures = data.figures
  const lastMonth = data.months[data.months.length - 2]
  const lastMonthName = lastMonth ? formatMonth(lastMonth.month, 'long') : t('figures.lastMonth')
  const comparison = wonComparison(figures.won_this_month_value, figures.won_last_month_value)
  return (
    <section className={styles.hero} aria-label={t('figures.title')}>
      <dl className={styles.figures}>
        <Figure
          label={t('figures.openPipeline')}
          value={formatMoney(figures.open_value)}
          foot={formatCount(figures.open_count, 'openDeal')}
        />
        <Figure label={t('fields.expected')} value={formatMoney(figures.expected)} foot={t('figures.expectedIs')} />
        <Figure
          label={t('figures.wonThisMonth')}
          value={formatMoney(figures.won_this_month_value)}
          foot={
            <>
              {formatCount(figures.won_this_month_count, 'deal')} · <ComparisonText comparison={comparison} month={lastMonthName} />
            </>
          }
        />
        <Figure
          label={t('followUps.title')}
          value={
            <>
              {formatNumber(counts.overdue)}
              {counts.overdue > 0 ? <OverduePill /> : <span className={styles.figureWord}>{t('figures.overdue')}</span>}
            </>
          }
          foot={t('figures.due', { due: counts.due })}
        />
      </dl>
      <div className={styles.rule} />
      <RevenueChart months={data.months} />
    </section>
  )
}
