import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { keys, refreshAfterChange } from '../../api/keys'
import type { Deal, StageId } from '../../api/types'
import { usualProbability } from '../../lib/meta'
import { apiPath } from '../../lib/paths'
import type { DealPayload } from './schema'

export function useDeals() {
  return useQuery({ queryKey: keys.deals(), queryFn: () => api.get<Deal[]>(apiPath('deal')) })
}

export function useDeal(id: number | null) {
  return useQuery({
    queryKey: keys.deal(id ?? 0),
    queryFn: () => api.get<Deal>(apiPath('deal', id ?? 0)),
    enabled: id !== null,
  })
}

export function useSaveDeal() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id?: number; values: Partial<DealPayload> }) =>
      id ? api.patch<Deal>(apiPath('deal', id), values) : api.post<Deal>(apiPath('deal'), values),
    onSuccess: () => {
      void refreshAfterChange(client, 'deal')
    },
  })
}

/** Changes a deal's stage from its page (BR-1 on the server). The page shows it at once. */
export function useChangeStage() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ deal, stage }: { deal: Deal; stage: StageId }) => api.patch<Deal>(apiPath('deal', deal.id), { stage }),
    onMutate: async ({ deal, stage }) => {
      await client.cancelQueries({ queryKey: keys.deal(deal.id) })
      client.setQueryData<Deal>(keys.deal(deal.id), { ...deal, stage, probability: usualProbability(stage), probability_by_hand: false })
      return { deal }
    },
    onError: (_error, _vars, context) => {
      if (context) client.setQueryData(keys.deal(context.deal.id), context.deal)
    },
    onSettled: () => {
      void refreshAfterChange(client, 'deal')
    },
  })
}
