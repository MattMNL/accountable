import { MomentText } from './DateText'
import { useText } from '../lib/language'
import styles from './AddedBy.module.css'

type Stamped = { created_at: string; updated_at: string; created_by_name: string; updated_by_name: string }

/** A person and when they did it: "Dana Ortiz", with "Dec 3, 2:15 PM" under it. */
export function ByWhom({ name, at }: { name: string; at: string }) {
  return (
    <>
      {name}
      <span className={styles.when}>
        <MomentText value={at} />
      </span>
    </>
  )
}

/** WHO-2: who added a record and who last changed it, and when, as rows of its Details. */
export function AddedBy({ record }: { record: Stamped }) {
  const t = useText()
  return (
    <>
      <dt>{t('fields.added_by')}</dt>
      <dd>
        <ByWhom name={record.created_by_name} at={record.created_at} />
      </dd>
      <dt>{t('fields.last_changed_by')}</dt>
      <dd>
        <ByWhom name={record.updated_by_name} at={record.updated_at} />
      </dd>
    </>
  )
}
