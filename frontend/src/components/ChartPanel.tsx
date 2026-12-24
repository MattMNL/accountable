import { Table2, LineChart } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { cx } from '../lib/cx'
import { useText } from '../lib/language'
import { Button } from './Button'
import styles from './ChartPanel.module.css'

/** "Show as table" and back (A11Y-6). */
export function TableToggle({ asTable, onToggle, className }: { asTable: boolean; onToggle: () => void; className?: string }) {
  const t = useText()
  return (
    <Button
      variant="quiet"
      className={cx(styles.toggle, className)}
      onClick={onToggle}
      icon={asTable ? <LineChart size={14} aria-hidden="true" /> : <Table2 size={14} aria-hidden="true" />}
    >
      {asTable ? t('charts.showAsChart') : t('charts.showAsTable')}
    </Button>
  )
}

type Props = {
  /** Names the measure and the period, such as "Revenue won, last 12 months". */
  title: string
  headline?: ReactNode
  /** The chart's one-line summary. */
  summary: string
  chart: ReactNode
  table: ReactNode
  className?: string
  /** For the box around the chart, such as to let it fill the panel. */
  bodyClassName?: string
  footer?: ReactNode
}

/** A panel with a chart, its summary, and the same numbers as a table. */
export function ChartPanel({ title, headline, summary, chart, table, className, bodyClassName, footer }: Props) {
  const [asTable, setAsTable] = useState(false)
  const titleId = useId()
  const summaryId = useId()
  return (
    <section className={cx(styles.panel, className)} aria-labelledby={titleId}>
      <div className={styles.head}>
        <div>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          {headline ? <p className={styles.headline}>{headline}</p> : null}
          <p id={summaryId} className={styles.summary}>
            {summary}
          </p>
        </div>
        <TableToggle asTable={asTable} onToggle={() => setAsTable((v) => !v)} />
      </div>
      {asTable ? table : <div className={bodyClassName}>{chart}</div>}
      {footer}
    </section>
  )
}

export type MiniColumn = { header: string; numeric?: boolean }

/** A chart's numbers as a small table. */
export function MiniTable({
  caption,
  columns,
  rows,
  onDark = false,
}: {
  caption: string
  columns: MiniColumn[]
  rows: ReactNode[][]
  onDark?: boolean
}) {
  return (
    <table className={cx(styles.miniTable, onDark && styles.onDark)}>
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column.header} scope="col" className={column.numeric ? styles.num : undefined}>
              {column.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, r) => (
          <tr key={r}>
            {row.map((cell, c) => (
              <td key={c} className={columns[c]?.numeric ? `${styles.num} mono` : undefined}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
