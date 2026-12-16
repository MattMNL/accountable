import { Search } from 'lucide-react'
import type { Ref } from 'react'
import styles from './SearchBox.module.css'

type Props = {
  /** Such as "Search contacts", for the label and the placeholder. */
  label: string
  value: string
  onChange: (value: string) => void
  ref?: Ref<HTMLInputElement>
}

export function SearchBox({ label, value, onChange, ref }: Props) {
  return (
    <label className={styles.box}>
      <Search size={16} aria-hidden="true" />
      <span className="sr-only">{label}</span>
      <input
        ref={ref}
        type="search"
        className={styles.input}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete="off"
        spellCheck={false}
      />
    </label>
  )
}
