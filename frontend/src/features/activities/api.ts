import {
  infiniteQueryOptions,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query'
import { api } from '../../api/client'
import { keys, refreshAfterChange } from '../../api/keys'
import type { Activity, RecordKind, TimelinePage } from '../../api/types'
import { todayISO } from '../../lib/dates'
import { apiPath } from '../../lib/paths'
import type { ActivityValues } from './schema'

export const PAGE_SIZE = 50

function timelineQuery(kind: RecordKind, id: number) {
  return infiniteQueryOptions({
    queryKey: keys.timeline(kind, id),
    queryFn: ({ pageParam }) => {
      const before = pageParam ? `&before=${encodeURIComponent(pageParam)}` : ''
      return api.get<TimelinePage>(`${apiPath(kind, id)}/timeline?limit=${PAGE_SIZE}${before}`)
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_before,
  })
}

/** A record's timeline, a page at a time. */
export function useTimeline(kind: RecordKind, id: number) {
  return useInfiniteQuery(timelineQuery(kind, id))
}

/** For a record's page: asks for the timeline beside the record and not after it, so that it's there
 * when the `Timeline` is drawn (PERF-4). Without an ID it asks for nothing. Only the `Timeline` is
 * drawn again when something in it changes, not the page. */
export function useEarlyTimeline(kind: RecordKind, id: number | null): void {
  useInfiniteQuery({ ...timelineQuery(kind, id ?? 0), enabled: id !== null, notifyOnChangeProps: [] })
}

export type LogOn = { contact_id: number } | { deal_id: number }

export function useLogActivity() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (values: ActivityValues & LogOn) => api.post<Activity>('/api/activities', values),
    onSuccess: () => {
      void refreshAfterChange(client, 'activity')
    },
  })
}

export function useUpdateActivity() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: number; values: Partial<ActivityValues> & { done?: boolean } }) =>
      api.patch<Activity>(`/api/activities/${id}`, values),
    onSuccess: () => {
      void refreshAfterChange(client, 'activity')
    },
  })
}

export async function deleteActivity(client: QueryClient, id: number): Promise<void> {
  await api.delete(`/api/activities/${id}`)
  void refreshAfterChange(client, 'activity')
}

type Timelines = InfiniteData<TimelinePage>

/** Ticks a follow-up done, or back, on every timeline at once, then saves it. */
export function useSetDone() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) => api.patch<Activity>(`/api/activities/${id}`, { done }),
    onMutate: async ({ id, done }) => {
      await client.cancelQueries({ queryKey: ['timeline'] })
      const before = client.getQueriesData<Timelines>({ queryKey: ['timeline'] })
      const today = todayISO()
      client.setQueriesData<Timelines>({ queryKey: ['timeline'] }, (data) =>
        data
          ? {
              ...data,
              pages: data.pages.map((page) => ({
                ...page,
                entries: page.entries.map((entry) =>
                  entry.key === `activity-${id}`
                    ? { ...entry, done, is_overdue: !done && entry.follow_up_on !== null && entry.follow_up_on < today }
                    : entry,
                ),
              })),
            }
          : data,
      )
      return { before }
    },
    onError: (_error, _vars, context) => {
      for (const [key, data] of context?.before ?? []) client.setQueryData(key, data)
    },
    onSettled: () => {
      void refreshAfterChange(client, 'activity')
    },
  })
}
