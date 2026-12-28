// The CRM's query keys, and refreshAfterChange(): the one list of which queries each kind of change
// refreshes.
import type { QueryClient } from '@tanstack/react-query'
import { impactKey, refreshQueries } from '../../api/refresh'
import type { CrmKind } from './types'

export const keys = {
  organizations: () => ['organizations', 'list'] as const,
  organization: (id: number) => ['organizations', 'detail', id] as const,
  contacts: () => ['contacts', 'list'] as const,
  contact: (id: number) => ['contacts', 'detail', id] as const,
  deals: () => ['deals', 'list'] as const,
  deal: (id: number) => ['deals', 'detail', id] as const,
  timeline: (kind: CrmKind, id: number) => ['timeline', kind, id] as const,
  impact: impactKey,
  pipeline: () => ['pipeline'] as const,
  dashboard: () => ['dashboard'] as const,
  search: (text: string) => ['search', text] as const,
}

export type ChangeKind = CrmKind | 'activity'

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

const DETAIL_ROOTS: Record<CrmKind, string> = {
  organization: 'organizations',
  contact: 'contacts',
  deal: 'deals',
}

/** Refreshes what a change affects. Pass `removed` after a delete, so that nothing asks for the deleted record again. */
export async function refreshAfterChange(
  client: QueryClient,
  kind: ChangeKind,
  options: { removed?: { kind: CrmKind; id: number } } = {},
): Promise<void> {
  const { removed } = options
  const gone = removed
    ? [[DETAIL_ROOTS[removed.kind], 'detail', removed.id], keys.timeline(removed.kind, removed.id), keys.impact(removed.kind, removed.id)]
    : []
  await refreshQueries(client, REFRESHES[kind], gone)
}
