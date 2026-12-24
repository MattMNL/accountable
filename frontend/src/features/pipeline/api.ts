import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useSyncExternalStore } from 'react'
import { api } from '../../api/client'
import { keys, refreshAfterChange } from '../../api/keys'
import type { Deal, MoveResult, Pipeline } from '../../api/types'
import { useToast } from '../../components/Toasts'
import { todayISO } from '../../lib/dates'
import { t } from '../../lib/language'
import { apiPath } from '../../lib/paths'
import { moveCard, shareCards, type MoveBody, type Moved, type Place } from './moves'

export function usePipeline() {
  return useQuery({
    queryKey: keys.pipeline(),
    queryFn: () => api.get<Pipeline>('/api/pipeline'),
    structuralSharing: (old, next) => shareCards(old as Pipeline | undefined, next as Pipeline),
  })
}

/** The board as the cache holds it this moment. useQuery passes a change on a task later, which
 * would draw the board's hundreds of cards a second time after a drop (PERF-3); the cache's own
 * listeners hear it at once, in the same drawing as the drop. */
export function useBoardData(): Pipeline | undefined {
  const client = useQueryClient()
  const subscribe = useCallback(
    (changed: () => void) =>
      client.getQueryCache().subscribe((event) => {
        if (event.query.queryKey[0] === keys.pipeline()[0]) changed()
      }),
    [client],
  )
  return useSyncExternalStore(subscribe, () => client.getQueryData<Pipeline>(keys.pipeline()))
}

const MOVING = ['move-deal']

type Sent = { deal: Deal; body: MoveBody; before: Pipeline; saved?: string }

export type MoveDeal = (dealId: number, to: Place, saved?: string) => Moved | null | Promise<Moved | null>

/** Moves a card. The board and its totals change at once, before the server answers (PIPE-6):
 * in the same moment as the drop, unless the board is still loading, which is stopped first.
 * `saved` is a message to show once it's saved. If saving fails, the board goes back to how it
 * was and a message says so instead. Either way the board then loads the server's own figures,
 * once no other move is still being saved. */
export function useMoveDeal(): MoveDeal {
  const client = useQueryClient()
  const toast = useToast()
  const { mutate } = useMutation({
    mutationKey: MOVING,
    mutationFn: ({ deal, body }: Sent) => api.post<MoveResult>(`${apiPath('deal', deal.id)}/move`, body),
    onSuccess: (_result, { saved }) => {
      if (saved) toast(saved)
    },
    onError: (_error, { deal, before }) => {
      client.setQueryData(keys.pipeline(), before)
      toast(t('board.moveFailed', { name: deal.name }), 'error')
    },
    onSettled: () => {
      // This move still counts as running here.
      if (client.isMutating({ mutationKey: MOVING }) <= 1) void refreshAfterChange(client, 'deal')
    },
  })

  return useCallback<MoveDeal>(
    (dealId, to, saved) => {
      const apply = () => {
        const before = client.getQueryData<Pipeline>(keys.pipeline())
        const moved = before ? moveCard(before, dealId, to, todayISO()) : null
        if (!before || !moved) return null
        client.setQueryData(keys.pipeline(), moved.board)
        mutate({ deal: moved.deal, body: moved.body, before, saved })
        return moved
      }
      // A board still loading would overwrite the move, so stop it first.
      if (client.isFetching({ queryKey: keys.pipeline() }) > 0) return client.cancelQueries({ queryKey: keys.pipeline() }).then(apply)
      return apply()
    },
    [client, mutate],
  )
}
