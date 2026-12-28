// The charts that Recharts draws, in a file that only the dashboard downloads (Decision 45).
import { lazy } from 'react'

const load = () => import('./drawnCharts')

/** `RevenueLine`, loaded when it's first drawn. It goes inside a `ChartArea`. */
export const RevenueLine = lazy(async () => ({ default: (await load()).RevenueLine }))

/** `DealsWonBars`, loaded when it's first drawn. It goes inside a `ChartArea`. */
export const DealsWonBars = lazy(async () => ({ default: (await load()).DealsWonBars }))

/** Starts the download, so that it runs beside the request for the figures and not after it. If it
 * fails, the charts fail with it, and their `ChartArea` says so. */
export function startLoadingCharts(): void {
  void Promise.allSettled([load()])
}
