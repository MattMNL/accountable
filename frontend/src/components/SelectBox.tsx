import { useId, type ReactNode } from 'react'
import styles from './SelectBox.module.css'

type Props<T extends string> = {
  label: string
  /** Shown before the label. */
  icon?: ReactNode
  value: T
  /** `lang` is the language an option's label is in, when it isn't the page's. */
  options: { id: T; label: string; lang?: string }[]
  onChange: (value: T) => void
}

/** A native dropdown with its name beside it, or above it on a phone, for a list's toolbar. */
export function SelectBox<T extends string>({ label, icon, value, options, onChange }: Props<T>) {
  const id = useId()
  return (
    <div className={styles.box}>
      <label htmlFor={id} className={styles.label}>
        {icon}
        {label}
      </label>
      <select
        id={id}
        className={styles.select}
        value={value}
        onChange={(event) => {
          const picked = options.find((option) => option.id === event.target.value)
          if (picked) onChange(picked.id)
        }}
      >
        {options.map((option) => (
          <option key={option.id} value={option.id} lang={option.lang}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}
