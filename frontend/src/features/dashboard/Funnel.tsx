import { Fragment } from 'react'
import type { FunnelStep } from '../../api/types'
import { ChartPanel, MiniTable } from '../../components/ChartPanel'
import { StageMarker } from '../../components/StageMarker'
import { cx } from '../../lib/cx'
import { formatCount, formatMoney, formatNumber } from '../../lib/format'
import { stageName } from '../../lib/meta'
import styles from './Dashboard.module.css'
import { funnelHeadline, funnelSummary } from './summaries'
import { useActiveRow } from './useActiveRow'

/** The funnel of deals added in the last 12 months (DASH-5): centred bars in the stages'
 * colours, joined by bands that say what share of the value carried on. */
export function Funnel({ funnel, className }: { funnel: FunnelStep[]; className?: string }) {
  const summary = funnelSummary(funnel)
  return (
    <ChartPanel
      title="Funnel, deals added in the last 12 months"
      headline={funnelHeadline(funnel) ?? undefined}
      summary={summary}
      className={className}
      chart={<Bars funnel={funnel} summary={summary} />}
      table={
        <MiniTable
          caption="Funnel, deals added in the last 12 months"
          columns={[
            { header: 'Stage reached' },
            { header: 'Deals', numeric: true },
            { header: 'Value', numeric: true },
            { header: 'Carried on', numeric: true },
          ]}
          rows={funnel.map((step) => [
            stageName(step.stage),
            formatNumber(step.count),
            formatMoney(step.value),
            step.carried === null ? '' : `${step.carried}%`,
          ])}
        />
      }
    />
  )
}

/** A bar's width as a share of the widest, never quite nothing. */
function share(value: number, largest: number): number {
  return Math.max(3, (value / largest) * 100)
}

function Bars({ funnel, summary }: { funnel: FunnelStep[]; summary: string }) {
  const { active, chartProps, rowProps } = useActiveRow(funnel.length)
  const largest = Math.max(1, funnel[0]?.value ?? 0)
  return (
    <div className={styles.funnel} role="group" aria-label={`Funnel of value reaching each stage. ${summary}`} {...chartProps}>
      {funnel.map((step, index) => {
        const width = share(step.value, largest)
        const previous = funnel[index - 1]
        const above = previous ? share(previous.value, largest) : 0
        return (
          <Fragment key={step.stage}>
            {index > 0 ? (
              <div className={styles.band}>
                <div
                  className={styles.bandShape}
                  aria-hidden="true"
                  style={{
                    clipPath: `polygon(${50 - above / 2}% 0, ${50 + above / 2}% 0, ${50 + width / 2}% 100%, ${50 - width / 2}% 100%)`,
                  }}
                />
                {step.carried !== null ? (
                  <p className={styles.bandText}>
                    <span className="mono">{step.carried}%</span> carried on
                  </p>
                ) : null}
              </div>
            ) : null}
            <div className={cx(styles.funnelRow, styles.row, active === index && styles.activeRow)} {...rowProps(index)}>
              <span className={styles.funnelStage}>
                <span className={styles.funnelMark}>
                  <StageMarker stage={step.stage} />
                </span>
                {stageName(step.stage)}
              </span>
              <span className={styles.funnelTrack} aria-hidden="true">
                <span className={cx(styles.funnelBar, styles[step.stage])} style={{ width: `${width}%` }} />
              </span>
              <span className={styles.funnelValue}>{formatMoney(step.value)}</span>
              {active === index ? (
                <span className={styles.tooltip} aria-hidden="true">
                  {stageName(step.stage)}: {formatMoney(step.value)} from {formatCount(step.count, 'deal')}
                </span>
              ) : null}
            </div>
          </Fragment>
        )
      })}
    </div>
  )
}
