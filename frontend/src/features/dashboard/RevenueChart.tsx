import { useId, useState } from 'react'
import { Trans } from 'react-i18next'
import { Area, CartesianGrid, ComposedChart, LabelList, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Month } from '../../api/types'
import { MiniTable, TableToggle } from '../../components/ChartPanel'
import { niceScale } from '../../lib/chartScale'
import { formatAxisMoney, formatCount, formatMoney, formatNumber } from '../../lib/format'
import { useText } from '../../lib/language'
import { useIsUprightPhone } from '../../lib/screen'
import { monthTicks, tipRow, useMonthRows, type MonthRow, type TipProps } from './chartRows'
import styles from './Dashboard.module.css'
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
          <Chart rows={rows} summary={summary} />
        )}
      </div>
    </div>
  )
}

function RevenueTip({ active, payload }: TipProps) {
  useText()
  const row = tipRow<MonthRow>(active, payload)
  if (!row) return null
  return (
    <div className={styles.tooltip}>
      <Trans
        i18nKey="revenue.tip"
        values={{ month: row.full, value: formatMoney(row.value), deals: formatCount(row.count, 'deal') }}
        components={{ month: <strong />, value: <span className="mono" /> }}
      />
    </div>
  )
}

// The colours are CSS variables, so the chart follows the tokens in light and dark mode (Decision 27).
const GREEN = 'var(--primary)'
const HERO = 'var(--hero)'
const MUTED = 'var(--ink-on-dark-muted)'

// The last month's value sits beside its point, or above it on an upright phone, which has no room
// beside the line.
const MARGIN = { top: 16, right: 76, bottom: 0, left: 0 }
const UPRIGHT_MARGIN = { top: 28, right: 8, bottom: 0, left: 0 }

function Chart({ rows, summary }: { rows: MonthRow[]; summary: string }) {
  const t = useText()
  const isUpright = useIsUprightPhone()
  const last = rows.length - 1
  const most = Math.max(0, ...rows.map((row) => row.value))
  // Round steps, four of them, as in Mockup C. With nothing won yet the axis still runs to $1K.
  const scale = niceScale(most > 0 ? most : 1000, 4)
  return (
    <div className={styles.chart}>
      <ResponsiveContainer width="100%" height={250}>
        <ComposedChart data={rows} margin={isUpright ? UPRIGHT_MARGIN : MARGIN} title={t('revenue.perMonth')} desc={summary}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid-on-dark)" />
          {/* "band" puts each month in the middle of its own slot, set in from both ends. */}
          <XAxis
            dataKey="label"
            scale="band"
            axisLine={false}
            tickLine={false}
            tick={{ fill: MUTED }}
            tickMargin={6}
            height={28}
            interval={0}
            ticks={monthTicks(rows, isUpright)}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: MUTED }}
            // A function of its own each time, so that the axis writes its amounts again in a new language.
            tickFormatter={(value: number) => formatAxisMoney(value)}
            width={48}
            domain={[0, scale.top]}
            ticks={scale.ticks}
          />
          <Tooltip content={RevenueTip} cursor={{ stroke: 'var(--chart-crosshair-on-dark)' }} isAnimationActive={false} />
          <Area type="linear" dataKey="value" stroke="none" fill={GREEN} fillOpacity={0.14} activeDot={false} isAnimationActive={false} />
          <Line
            type="linear"
            dataKey="value"
            stroke={GREEN}
            strokeWidth={2}
            dot={({ cx, cy, index }) =>
              index === last ? <circle key="end" cx={cx} cy={cy} r={4.5} fill={GREEN} stroke={HERO} strokeWidth={2} /> : <g key={index} />
            }
            activeDot={{ r: 5, fill: GREEN, stroke: HERO, strokeWidth: 2 }}
            isAnimationActive={false}
          >
            <LabelList
              dataKey="value"
              content={({ x, y, index, value }) =>
                index === last ? (
                  <text
                    x={Number(x) + (isUpright ? 6 : 10)}
                    y={Number(y) + (isUpright ? -12 : 4)}
                    textAnchor={isUpright ? 'end' : 'start'}
                    fill="var(--ink-on-dark)"
                    // An edge in the hero's own colour, so the line stays clear of the figure.
                    stroke={HERO}
                    strokeWidth={4}
                    paintOrder="stroke"
                    className="mono"
                    fontSize={12}
                  >
                    {formatMoney(Number(value))}
                  </text>
                ) : null
              }
            />
          </Line>
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
