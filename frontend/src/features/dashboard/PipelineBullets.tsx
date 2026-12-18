import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import type { StageTotals } from '../../api/types'
import { ChartPanel, MiniTable } from '../../components/ChartPanel'
import { LatePill } from '../../components/Pill'
import { StageMarker } from '../../components/StageMarker'
import { cx } from '../../lib/cx'
import { formatCount, formatMoney, formatNumber } from '../../lib/format'
import { stageName } from '../../lib/meta'
import styles from './Dashboard.module.css'
import { stagesSummary } from './summaries'
import { useActiveRow } from './useActiveRow'

/** The open pipeline by stage (DASH-4): a bullet bar for each stage, the value in the stage's
 * colour with a thin Midnight bar inside it for the expected revenue. */
export function PipelineBullets({
  stages,
  openValue,
  lateCount,
  className,
}: {
  stages: StageTotals[]
  openValue: number
  lateCount: number
  className?: string
}) {
  const summary = stagesSummary(stages)
  return (
    <ChartPanel
      title="Open pipeline by stage"
      headline={formatMoney(openValue)}
      summary={summary}
      className={cx(styles.fill, className)}
      bodyClassName={styles.fillBody}
      chart={<Bullets stages={stages} summary={summary} />}
      table={
        <MiniTable
          caption="Open pipeline by stage"
          columns={[
            { header: 'Stage' },
            { header: 'Deals', numeric: true },
            { header: 'Value', numeric: true },
            { header: 'Expected revenue', numeric: true },
          ]}
          rows={stages.map((s) => [stageName(s.stage), formatNumber(s.count), formatMoney(s.value), formatMoney(s.expected)])}
        />
      }
      footer={
        <div className={styles.panelFoot}>
          {lateCount > 0 ? (
            <span className={styles.late}>
              <LatePill />
              {formatCount(lateCount, 'deal')} past their close date
            </span>
          ) : (
            <span>No deals past their close date</span>
          )}
          <Link to="/pipeline">
            Open the pipeline <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      }
    />
  )
}

function Bullets({ stages, summary }: { stages: StageTotals[]; summary: string }) {
  const { active, chartProps, rowProps } = useActiveRow(stages.length)
  const largest = Math.max(1, ...stages.map((s) => s.value))
  const width = (value: number) => `${(value / largest) * 100}%`
  const tip = (s: StageTotals) =>
    `${stageName(s.stage)}: ${formatMoney(s.value)} from ${formatCount(s.count, 'deal')}, expected ${formatMoney(s.expected)}`
  return (
    <>
      <div className={styles.legend} aria-hidden="true">
        <span>
          <i className={styles.legendValue}>
            {stages.map((s) => (
              <i key={s.stage} className={styles[s.stage]} />
            ))}
          </i>
          Value
        </span>
        <span>
          <i className={styles.legendExpected} />
          Expected revenue
        </span>
      </div>
      <div className={styles.bullets} role="group" aria-label={`Open pipeline by stage. ${summary}`} {...chartProps}>
        {stages.map((s, index) => (
          <div key={s.stage} className={cx(styles.row, active === index && styles.activeRow)} {...rowProps(index)}>
            <div className={styles.bulletTop}>
              <StageMarker stage={s.stage} />
              <span className={styles.bulletName}>{stageName(s.stage)}</span>
              <span className={styles.bulletCount}>{formatCount(s.count, 'deal')}</span>
              <span className={styles.bulletValue}>{formatMoney(s.value)}</span>
            </div>
            <div className={styles.track} aria-hidden="true">
              <span className={cx(styles.bar, styles[s.stage])} style={{ width: width(s.value) }} />
              <span className={styles.expected} style={{ width: width(s.expected) }} />
            </div>
            <p className={styles.bulletNote}>
              Expected revenue <span className="mono">{formatMoney(s.expected)}</span>
            </p>
            {active === index ? (
              <div className={styles.tooltip} aria-hidden="true">
                {tip(s)}
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </>
  )
}
