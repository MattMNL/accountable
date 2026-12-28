import { Check, X } from 'lucide-react'
import type { JSX } from 'react'
import { cx } from '../../lib/cx'
import { useText } from '../../lib/language'
import type { StageId } from '../api/types'
import { stageName } from '../lib/meta'
import styles from './StageMarker.module.css'

// The usual sizes are made once, so a table that redraws its rows skips them (PERF-1).
const ICONS: Record<'won' | 'lost', Record<number, JSX.Element>> = {
  won: { 12: <Check size={12} strokeWidth={2.5} />, 14: <Check size={14} strokeWidth={2.5} /> },
  lost: { 12: <X size={12} strokeWidth={2.5} />, 14: <X size={14} strokeWidth={2.5} /> },
}

/** A dot for an open stage, a tick for Won and a cross for Lost. Always shown beside the
 * stage's name, so it's hidden from screen readers. */
export function StageMarker({ stage, size = 14 }: { stage: StageId; size?: number }) {
  if (stage === 'won' || stage === 'lost') {
    const Icon = stage === 'won' ? Check : X
    return (
      <span className={cx(styles.marker, styles[stage])} aria-hidden="true">
        {ICONS[stage][size] ?? <Icon size={size} strokeWidth={2.5} />}
      </span>
    )
  }
  return <span className={cx(styles.marker, styles.dot, styles[stage])} aria-hidden="true" />
}

export function StageLabel({ stage }: { stage: StageId }) {
  useText()
  return (
    <span className={styles.label}>
      <StageMarker stage={stage} />
      {stageName(stage)}
    </span>
  )
}
