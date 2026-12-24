import { Trans } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Month } from '../../api/types'
import { ChartPanel, MiniTable } from '../../components/ChartPanel'
import { niceScale } from '../../lib/chartScale'
import { formatCount, formatMoney, formatNumber } from '../../lib/format'
import { useText } from '../../lib/language'
import { useIsUprightPhone } from '../../lib/screen'
import { monthTicks, tipRow, useMonthRows, type MonthRow, type TipProps } from './chartRows'
import styles from './Dashboard.module.css'
import { busiestMonths, dealsWonSummary, totalWon } from './summaries'

/** Deals won per month over the last 12 months (DASH-3): bars 62% of their month's slot and at
 * most 24 px wide, with 4 px rounded tops, and labels on the busiest months. */
export function DealsWonChart({ months, className }: { months: Month[]; className?: string }) {
  const t = useText()
  const rows = useMonthRows(months)
  const summary = dealsWonSummary(months)
  return (
    <ChartPanel
      title={t('dealsWon.title')}
      headline={formatCount(totalWon(months).count, 'deal')}
      summary={summary}
      className={className}
      chart={<Chart rows={rows} summary={summary} />}
      table={
        <MiniTable
          caption={t('dealsWon.perMonth')}
          columns={[
            { header: t('revenue.month') },
            { header: t('dealsWon.won'), numeric: true },
            { header: t('revenue.won'), numeric: true },
          ]}
          rows={rows.map((row) => [row.full, formatNumber(row.count), formatMoney(row.value)])}
        />
      }
    />
  )
}

function WonTip({ active, payload }: TipProps) {
  useText()
  const row = tipRow<MonthRow>(active, payload)
  if (!row) return null
  return (
    <div className={styles.tooltip}>
      <Trans
        i18nKey="dealsWon.tip"
        count={row.count}
        values={{ month: row.full, deals: formatCount(row.count, 'deal'), value: formatMoney(row.value) }}
        components={{ month: <strong />, value: <span className="mono" /> }}
      />
    </div>
  )
}

// The colours are CSS variables, so the chart follows the tokens in light and dark mode (Decision 27).
const MUTED = 'var(--ink-muted)'

function Chart({ rows, summary }: { rows: MonthRow[]; summary: string }) {
  const t = useText()
  const isUpright = useIsUprightPhone()
  const busiest = busiestMonths(rows)
  // Three steps in whole numbers, as in Mockup C.
  const scale = niceScale(Math.max(1, ...rows.map((row) => row.count)), 3, { integer: true })
  return (
    <div className={styles.chart}>
      <ResponsiveContainer width="100%" height={250}>
        <BarChart
          data={rows}
          margin={{ top: 16, right: 12, bottom: 0, left: 0 }}
          barCategoryGap="19%"
          title={t('dealsWon.perMonth')}
          desc={summary}
        >
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fill: MUTED }}
            tickMargin={6}
            height={28}
            interval={0}
            ticks={monthTicks(rows, isUpright)}
          />
          <YAxis axisLine={false} tickLine={false} tick={{ fill: MUTED }} width={24} domain={[0, scale.top]} ticks={scale.ticks} />
          <Tooltip content={WonTip} cursor={{ fill: 'var(--page)' }} isAnimationActive={false} />
          <Bar dataKey="count" fill="var(--primary-text)" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}>
            <LabelList
              dataKey="count"
              content={({ x, y, width, index, value }) => {
                const row = index === undefined ? undefined : rows[index]
                if (!row || !busiest.has(row.month)) return null
                return (
                  <text
                    x={Number(x) + Number(width) / 2}
                    y={Number(y) - 6}
                    textAnchor="middle"
                    fill="var(--ink)"
                    className="mono"
                    fontSize={12}
                    fontWeight={500}
                  >
                    {formatNumber(Number(value))}
                  </text>
                )
              }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
