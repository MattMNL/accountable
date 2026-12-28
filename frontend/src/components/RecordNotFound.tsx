import { useText } from '../lib/language'
import type { RecordKind } from '../lib/paths'
import { BackToList } from './BackToList'
import { EmptyState } from './EmptyState'
import { PageHeader } from './PageHeader'

/** A record page whose record doesn't exist, such as one that was deleted. */
export function RecordNotFound({ kind }: { kind: RecordKind }) {
  const t = useText()
  return (
    <>
      <PageHeader title={t(`notFound.${kind}.title`)} back={<BackToList kind={kind} />} />
      <EmptyState message={t(`notFound.${kind}.text`)} />
    </>
  )
}
