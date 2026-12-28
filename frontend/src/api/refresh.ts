// Refreshing what a change affects. Each area has its own list of which queries each kind of change refreshes.
import type { Query, QueryClient, QueryKey } from '@tanstack/react-query'
import type { RecordKind } from '../lib/paths'

/** The query for what deleting a record would affect, which useConfirmDelete asks for. */
export const impactKey = (kind: RecordKind, id: number) => ['impact', kind, id] as const

/** Refreshes the queries whose keys start with one of `roots`, such as "deals". After a delete, `gone` has the deleted
 * record's own queries: they're left out, so nothing asks for it again, and dropped once nothing shows them. */
export async function refreshQueries(client: QueryClient, roots: readonly string[], gone: readonly QueryKey[] = []): Promise<void> {
  for (const key of gone) forget(client, key)
  const keep = (query: Query) => !gone.some((key) => startsWith(query.queryKey, key))
  await Promise.all(roots.map((root) => client.invalidateQueries({ queryKey: [root], predicate: keep })))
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
