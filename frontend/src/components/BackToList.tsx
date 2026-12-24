import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'
import type { RecordKind } from '../api/types'
import { useText } from '../lib/language'
import { listPath } from '../lib/paths'
import layout from './Layout.module.css'

/** "Back to Deals", above a record's name. */
export function BackToList({ kind }: { kind: RecordKind }) {
  const t = useText()
  return (
    <Link to={listPath(kind)} className={layout.back}>
      <ArrowLeft size={16} aria-hidden="true" />
      {t(`back.${kind}`)}
    </Link>
  )
}
