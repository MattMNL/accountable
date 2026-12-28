import { useConfirmDelete } from '../../components/useConfirmDelete'
import { refreshAfterChange } from '../api/keys'
import type { ContactImpact, CrmKind, DealImpact, OrganizationImpact } from '../api/types'
import { deleteQuestion, type DeleteTarget } from './deletes'

type Impact = OrganizationImpact | ContactImpact | DealImpact

/** Asks before deleting one of the CRM's records, then deletes it (DEL-1). `onDeleted` runs before the lists refresh,
 * so a record page can leave first. */
export function useDeleteRecord(kind: CrmKind, onDeleted?: (id: number) => void) {
  return useConfirmDelete<Impact>(kind, {
    question: (name, impact) => deleteQuestion({ kind, name, impact } as DeleteTarget),
    refresh: (client, id) => refreshAfterChange(client, kind, { removed: { kind, id } }),
    onDeleted,
  })
}
