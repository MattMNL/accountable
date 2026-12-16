import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'
import { EmptyState } from './EmptyState'
import { PageHeader } from './PageHeader'
import layout from './Layout.module.css'

type Props = { kind: string; listTitle: string; listPath: string }

/** A record page whose record doesn't exist, such as one that was deleted. */
export function RecordNotFound({ kind, listTitle, listPath }: Props) {
  return (
    <>
      <PageHeader
        title={`No such ${kind}`}
        back={
          <Link to={listPath} className={layout.back}>
            <ArrowLeft size={16} aria-hidden="true" />
            Back to {listTitle}
          </Link>
        }
      />
      <EmptyState message={`This ${kind} doesn't exist. It may have been deleted.`} />
    </>
  )
}
