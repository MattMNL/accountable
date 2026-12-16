// The query keys, and refreshAfterChange(): the one list of which queries each kind of change
// refreshes.
import type { Query, QueryClient, QueryKey } from '@tanstack/react-query'
import type { RecordKind } from './types'

export const keys = {
  organizations: () => ['organizations', 'list'] as const,
  organization: (id: number) => ['organizations', 'detail', id] as const,
  contacts: () => ['contacts', 'list'] as const,
  contact: (id: number) => ['contacts', 'detail', id] as const,
  deals: () => ['deals', 'list'] as const,
  deal: (id: number) => ['deals', 'detail', id] as const,
  timeline: (kind: RecordKind, id: number) => ['timeline', kind, id] as const,
  impact: (kind: RecordKind, id: number) => ['impact', kind, id] as const,
  pipeline: () => ['pipeline'] as const,
  dashboard: () => ['dashboard'] as const,
  search: (text: string) => ['search', text] as const,
}

export type ChangeKind = RecordKind | 'activity'

const EVERYTHING = ['organizations', 'contacts', 'deals', 'timeline', 'impact', 'pipeline', 'dashboard', 'search']

/** Which queries each kind of change makes out of date. Names, counts and totals show up across
 * the lists, the records, the timelines, the board and the dashboard, so a change to a record
 * refreshes all of them. An activity shows only on timelines and the dashboard. */
export const REFRESHES: Record<ChangeKind, string[]> = {
  organization: EVERYTHING,
  contact: EVERYTHING,
  deal: EVERYTHING,
  activity: ['timeline', 'impact', 'dashboard'],
}

const DETAIL_ROOTS: Record<RecordKind, string> = {
  organization: 'organizations',
  contact: 'contacts',
  deal: 'deals',
}

/** Refreshes what a change affects. Pass `removed` after a delete: the deleted record's own
 * queries are left out, so nothing asks for it again, and dropped once nothing shows them. */
export async function refreshAfterChange(
  client: QueryClient,
  kind: ChangeKind,
  options: { removed?: { kind: RecordKind; id: number } } = {},
): Promise<void> {
  const { removed } = options
  const gone: QueryKey[] = removed
    ? [[DETAIL_ROOTS[removed.kind], 'detail', removed.id], keys.timeline(removed.kind, removed.id), keys.impact(removed.kind, removed.id)]
    : []
  for (const key of gone) forget(client, key)
  const keep = (query: Query) => !gone.some((key) => startsWith(query.queryKey, key))
  await Promise.all(REFRESHES[kind].map((root) => client.invalidateQueries({ queryKey: [root], predicate: keep })))
}

function startsWith(queryKey: QueryKey, prefix: QueryKey): boolean {
  return prefix.every((part, index) => queryKey[index] === part)
}

/** Stops a deleted record's queries and drops them. A page or dialog still showing one, such as
 * the record page that is leaving, keeps its copy until it goes. */
function forget(client: QueryClient, key: QueryKey) {
  const cache = client.getQueryCache()
  for (const query of cache.findAll({ queryKey: key })) {
    void query.cancel({ revert: true })
    if (query.getObserversCount() === 0) {
      cache.remove(query)
      continue
    }
    const stop = cache.subscribe((event) => {
      if (event.type !== 'observerRemoved' || event.query !== query || query.getObserversCount() > 0) return
      stop()
      cache.remove(query)
    })
  }
}
