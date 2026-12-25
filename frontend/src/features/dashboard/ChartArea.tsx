import { Component, Suspense, type ReactNode } from 'react'
import { Loading } from '../../components/Skeleton'
import { useText } from '../../lib/language'
import styles from './Dashboard.module.css'

/** The place of a chart from `lazyCharts.ts`. It has the chart's height from the start, so nothing
 * moves when the chart appears, and says so if the chart can't be loaded (Decision 45). */
export function ChartArea({ children }: { children: ReactNode }) {
  return (
    <div className={styles.chartArea}>
      <ChartBoundary>
        <Suspense fallback={<ChartLoading />}>{children}</Suspense>
      </ChartBoundary>
    </div>
  )
}

function ChartLoading() {
  const t = useText()
  return (
    <Loading label={t('loading.chart')}>
      <div className={styles.chartLoading} />
    </Loading>
  )
}

/** Catches a chart that can't be loaded, as in a tab left open since before a release, whose file is
 * gone. React keeps the failure and logs it, so only a refresh helps. */
class ChartBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override render() {
    return this.state.failed ? <ChartProblem /> : this.props.children
  }
}

function ChartProblem() {
  const t = useText()
  return (
    <p role="status" className={styles.chartProblem}>
      {t('charts.problem')}
    </p>
  )
}
