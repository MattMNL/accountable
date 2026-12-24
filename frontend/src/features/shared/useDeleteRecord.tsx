import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { api } from '../../api/client'
import { keys, refreshAfterChange } from '../../api/keys'
import type { ContactImpact, DealImpact, OrganizationImpact, RecordKind } from '../../api/types'
import { ConfirmDelete } from '../../components/ConfirmDelete'
import { useToast } from '../../components/Toasts'
import { deleteQuestion, type DeleteTarget } from '../../lib/deletes'
import { useText } from '../../lib/language'
import { apiPath } from '../../lib/paths'

type Impact = OrganizationImpact | ContactImpact | DealImpact
type Target = { id: number; name: string }

/** Asks before deleting a record, with the counts of what goes with it (DEL-1), then deletes
 * it and says so. `onDeleted` runs before the lists refresh, so a record page can leave first. */
export function useDeleteRecord(kind: RecordKind, onDeleted?: (id: number) => void) {
  useText()
  const client = useQueryClient()
  const toast = useToast()
  const [target, setTarget] = useState<Target | null>(null)
  const [open, setOpen] = useState(false)

  const impact = useQuery({
    queryKey: keys.impact(kind, target?.id ?? 0),
    queryFn: () => api.get<Impact>(`${apiPath(kind, target?.id)}/delete-impact`),
    enabled: open && target !== null,
    staleTime: 0,
    gcTime: 0,
  })

  const question = deleteQuestion({ kind, name: target?.name ?? '', impact: impact.data } as DeleteTarget)

  async function confirm() {
    if (!target) return
    await api.delete(apiPath(kind, target.id))
    toast(question.done)
    onDeleted?.(target.id)
    void refreshAfterChange(client, kind, { removed: { kind, id: target.id } })
  }

  const dialog = target ? <ConfirmDelete open={open} onOpenChange={setOpen} question={question} onConfirm={confirm} /> : null
  // The same function every time, so the pipeline's hundreds of cards don't draw again (PERF-1).
  const ask = useCallback((record: Target) => {
    setTarget(record)
    setOpen(true)
  }, [])

  return { ask, dialog }
}
