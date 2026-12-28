import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { api } from '../api/client'
import { impactKey } from '../api/refresh'
import { useText } from '../lib/language'
import { apiPath, type RecordKind } from '../lib/paths'
import { ConfirmDelete, type DeleteQuestion } from './ConfirmDelete'
import { useToast } from './Toasts'

type Target = { id: number; name: string }

type Options<Impact> = {
  /** The words to ask with, from the record's name and the counts of what goes with it, once they're in. */
  question: (name: string, impact: Impact | undefined) => DeleteQuestion
  /** Refreshes what the delete affects. */
  refresh: (client: QueryClient, id: number) => Promise<void>
  /** Runs before the lists refresh, so a record page can leave first. */
  onDeleted?: (id: number) => void
}

/** Asks before deleting a record, with the counts of what goes with it (DEL-1), then deletes
 * it and says so. Each area gives its own words and says what to refresh. */
export function useConfirmDelete<Impact>(kind: RecordKind, { question: questionFor, refresh, onDeleted }: Options<Impact>) {
  useText()
  const client = useQueryClient()
  const toast = useToast()
  const [target, setTarget] = useState<Target | null>(null)
  const [open, setOpen] = useState(false)

  const impact = useQuery({
    queryKey: impactKey(kind, target?.id ?? 0),
    queryFn: () => api.get<Impact>(`${apiPath(kind, target?.id)}/delete-impact`),
    enabled: open && target !== null,
    staleTime: 0,
    gcTime: 0,
  })

  const question = questionFor(target?.name ?? '', impact.data)

  async function confirm() {
    if (!target) return
    await api.delete(apiPath(kind, target.id))
    toast(question.done)
    onDeleted?.(target.id)
    void refresh(client, target.id)
  }

  const dialog = target ? <ConfirmDelete open={open} onOpenChange={setOpen} question={question} onConfirm={confirm} /> : null
  // The same function every time, so the pipeline's hundreds of cards don't draw again (PERF-1).
  const ask = useCallback((record: Target) => {
    setTarget(record)
    setOpen(true)
  }, [])

  return { ask, dialog }
}
