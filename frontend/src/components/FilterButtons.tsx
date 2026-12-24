import type { ReactNode } from 'react'
import { formatNumber } from '../lib/format'
import { useText } from '../lib/language'
import { useScreen } from '../lib/screen'
import type { FilterOption } from '../lib/table'
import styles from './FilterButtons.module.css'
import { SelectBox } from './SelectBox'

type Props<T extends string> = {
  /** Such as "Filter by status". */
  label: string
  /** The dropdown's name on a phone, such as "Status". */
  name: string
  options: FilterOption<T>[]
  value: T
  onChange: (value: T) => void
  marker?: (id: T) => ReactNode
}

/** A row of buttons, each with its count. The chosen one is pressed. On a phone, where eight buttons
 * would fill half the screen, it's a dropdown with the same counts (TBL-7). */
export function FilterButtons<T extends string>({ label, name, options, value, onChange, marker }: Props<T>) {
  useText()
  if (useScreen() === 'phone') {
    const choices = options.map((option) => ({ id: option.id, label: `${option.label} (${formatNumber(option.count)})` }))
    return <SelectBox label={name} value={value} options={choices} onChange={onChange} />
  }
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
