import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, useState } from 'react'
import { api, errorMessage } from '../../api/client'
import { keys, refreshAfterChange } from '../../api/keys'
import type { Activity, Dashboard, FollowUp } from '../../api/types'
import { useToast } from '../../components/Toasts'
import { t } from '../../lib/language'
import { followUpCounts, followUpList, withMark, type FollowUpCounts, type Mark } from './marks'

/** The dashboard's figures, fetched again on every visit (DASH-8). Until that fetch is back,
 * what an earlier visit left in the cache isn't shown, so a figure is never out of date. */
export function useDashboard() {
  const query = useQuery({
    queryKey: keys.dashboard(),
    queryFn: () => api.get<Dashboard>('/api/dashboard'),
    refetchOnMount: 'always',
  })
  const fresh = query.isFetchedAfterMount || query.isError
  return { data: fresh ? query.data : undefined, error: query.error, isError: query.isError }
}

export type FollowUpsState = {
  items: FollowUp[]
  counts: FollowUpCounts
  setDone: (item: FollowUp, done: boolean) => void
}

/** The follow-ups and their counts, with Mark done and Undo (Decision 8). What's marked here is
 * kept until the dashboard is next opened. */
export function useFollowUps(data: Dashboard | undefined): FollowUpsState {
  const client = useQueryClient()
  const toast = useToast()
  const [marks, setMarks] = useState<ReadonlyMap<number, Mark>>(new Map())
  const server = useMemo(() => data?.follow_ups ?? [], [data])
  const items = useMemo(() => followUpList(server, marks), [server, marks])
  const counts = useMemo(
    () => followUpCounts({ overdue: data?.figures.follow_ups_overdue ?? 0, due: data?.figures.follow_ups_due ?? 0 }, server, marks),
    [data, server, marks],
  )
  const save = useMutation({
    mutationFn: ({ item, done }: { item: FollowUp; done: boolean }) => api.patch<Activity>(`/api/activities/${item.id}`, { done }),
    onError: (error, { item, done }) => {
      setMarks((current) => {
        const next = new Map(current)
        const mark = next.get(item.id)
        if (mark) next.set(item.id, { ...mark, done: !done })
        return next
      })
      toast(t('followUps.saveFailed', { problem: errorMessage(error) }), 'error')
    },
    onSettled: () => {
      void refreshAfterChange(client, 'activity')
    },
  })
  const { mutate } = save
  const setDone = useCallback(
    (item: FollowUp, done: boolean) => {
      setMarks((current) => withMark(current, items, item, done))
      mutate({ item, done })
    },
    [items, mutate],
  )
  return { items, counts, setDone }
}
