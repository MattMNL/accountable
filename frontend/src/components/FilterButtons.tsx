import type { ReactNode } from 'react'
import { formatNumber } from '../lib/format'
import type { FilterOption } from '../lib/table'
import styles from './FilterButtons.module.css'

type Props<T extends string> = {
  /** Such as "Filter by status". */
  label: string
  options: FilterOption<T>[]
  value: T
  onChange: (value: T) => void
  marker?: (id: T) => ReactNode
}

/** A row of buttons, each with its count. The chosen one is pressed. */
export function FilterButtons<T extends string>({ label, options, value, onChange, marker }: Props<T>) {
  return (
    <div role="group" aria-label={label} className={styles.group}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className={styles.option}
          aria-pressed={option.id === value}
          onClick={() => onChange(option.id)}
        >
          {marker?.(option.id)}
          {option.label}
          <span className={styles.count}>{formatNumber(option.count)}</span>
        </button>
      ))}
    </div>
  )
}
