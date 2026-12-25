import { useEffect } from 'react'
import type { Dashboard } from '../../api/types'
import { LoadProblem } from '../../components/LoadProblem'
import { PageHeader } from '../../components/PageHeader'
import { Loading, SkeletonBlock } from '../../components/Skeleton'
import { formatLongDate } from '../../lib/dates'
import { useText } from '../../lib/language'
import { useDashboard, useFollowUps } from './api'
import styles from './Dashboard.module.css'
import { DealsWonChart } from './DealsWonChart'
import { FollowUps } from './FollowUps'
import { Funnel } from './Funnel'
import { Hero } from './Hero'
import { startLoadingCharts } from './lazyCharts'
import { PipelineBullets } from './PipelineBullets'
import { RecentActivity } from './RecentActivity'

/** The dashboard (DASH-1 to DASH-8), laid out as Mockup C. */
export function DashboardPage() {
  const t = useText()
  const dashboard = useDashboard()
  useEffect(startLoadingCharts, [])
  return (
    <>
      <PageHeader title={t('pages.dashboard')} accent={formatLongDate(new Date())} />
      {dashboard.data ? (
        <Figures data={dashboard.data} />
      ) : dashboard.isError ? (
        <LoadProblem what="dashboard" error={dashboard.error} />
      ) : (
        <Loading label={t('loading.dashboard')}>
          <div className={styles.grid}>
            <div className={styles.skeletonHero} />
            <div className={styles.span7}>
              <SkeletonBlock height={520} radius={12} />
            </div>
            <div className={styles.span5}>
              <SkeletonBlock height={520} radius={12} />
            </div>
          </div>
        </Loading>
      )}
    </>
  )
}

function Figures({ data }: { data: Dashboard }) {
  const followUps = useFollowUps(data)
  return (
    <div className={styles.grid}>
      <Hero data={data} counts={followUps.counts} />
      <FollowUps {...followUps} today={data.today} className={styles.span7} />
      <PipelineBullets stages={data.stages} openValue={data.figures.open_value} lateCount={data.late_count} className={styles.span5} />
      <DealsWonChart months={data.months} className={styles.span5} />
      <Funnel funnel={data.funnel} className={styles.span7} />
      <RecentActivity entries={data.recent} className={styles.span12} />
    </div>
  )
}
