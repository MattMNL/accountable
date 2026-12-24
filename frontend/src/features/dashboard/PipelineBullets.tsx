import { ArrowRight } from 'lucide-react'
import { Trans } from 'react-i18next'
import { Link } from 'react-router'
import type { StageTotals } from '../../api/types'
import { ChartPanel, MiniTable } from '../../components/ChartPanel'
import { LatePill } from '../../components/Pill'
import { StageMarker } from '../../components/StageMarker'
import { cx } from '../../lib/cx'
import { formatCount, formatMoney, formatNumber } from '../../lib/format'
import { useText } from '../../lib/language'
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
  const t = useText()
  const summary = stagesSummary(stages)
  return (
    <ChartPanel
      title={t('byStage.title')}
      headline={formatMoney(openValue)}
      summary={summary}
      className={cx(styles.fill, className)}
      bodyClassName={styles.fillBody}
      chart={<Bullets stages={stages} summary={summary} />}
      table={
        <MiniTable
          caption={t('byStage.title')}
          columns={[
            { header: t('fields.stage') },
            { header: t('pages.deals'), numeric: true },
            { header: t('fields.value'), numeric: true },
            { header: t('fields.expected'), numeric: true },
          ]}
          rows={stages.map((s) => [stageName(s.stage), formatNumber(s.count), formatMoney(s.value), formatMoney(s.expected)])}
        />
      }
      footer={
        <div className={styles.panelFoot}>
          {lateCount > 0 ? (
            <span className={styles.late}>
              <LatePill />
              {t('byStage.late', { deals: formatCount(lateCount, 'deal') })}
            </span>
          ) : (
            <span>{t('byStage.noneLate')}</span>
          )}
          <Link to="/pipeline">
            {t('byStage.open')} <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      }
    />
  )
}

function Bullets({ stages, summary }: { stages: StageTotals[]; summary: string }) {
  const t = useText()
  const { active, chartProps, rowProps } = useActiveRow(stages.length)
  const largest = Math.max(1, ...stages.map((s) => s.value))
  const width = (value: number) => `${(value / largest) * 100}%`
  const tip = (s: StageTotals) =>
    t('byStage.tip', {
      stage: stageName(s.stage),
      value: formatMoney(s.value),
      deals: formatCount(s.count, 'deal'),
      expected: formatMoney(s.expected),
    })
  return (
    <>
      <div className={styles.legend} aria-hidden="true">
        <span>
          <i className={styles.legendValue}>
            {stages.map((s) => (
              <i key={s.stage} className={styles[s.stage]} />
            ))}
          </i>
          {t('fields.value')}
        </span>
        <span>
          <i className={styles.legendExpected} />
          {t('fields.expected')}
        </span>
      </div>
      <div className={styles.bullets} role="group" aria-label={t('byStage.chart', { summary })} {...chartProps}>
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
              <Trans
                i18nKey="byStage.expected"
                values={{ value: formatMoney(s.expected) }}
                components={{ value: <span className="mono" /> }}
              />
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
