// @vitest-environment node
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { impactKey, refreshQueries } from './refresh'

/** Shows a query, as a page does, and gives what it asks with and a way to stop showing it. */
function watch(client: QueryClient, queryKey: readonly unknown[]) {
  const ask = vi.fn(async () => ({}))
  return { ask, stop: new QueryObserver(client, { queryKey, queryFn: ask }).subscribe(() => {}) }
}

async function settled(client: QueryClient) {
  await vi.waitFor(() => expect(client.isFetching()).toBe(0))
}

describe('refreshQueries', () => {
  it('asks again for every query under the names it is given, and for no others', async () => {
    const client = new QueryClient()
    const list = watch(client, ['products', 'list'])
    const record = watch(client, ['products', 'detail', 7])
    const other = watch(client, ['settings'])
    await settled(client)
    await refreshQueries(client, ['products'])
    expect(list.ask).toHaveBeenCalledTimes(2)
    expect(record.ask).toHaveBeenCalledTimes(2)
    expect(other.ask).toHaveBeenCalledTimes(1)
    for (const { stop } of [list, record, other]) stop()
  })

  it("leaves a deleted record's own queries alone, and drops them once nothing shows them", async () => {
    const client = new QueryClient()
    const gone = [['products', 'detail', 7], impactKey('deal', 7)]
    const list = watch(client, ['products', 'list'])
    const record = watch(client, gone[0]!)
    client.setQueryData(gone[1]!, { activities: 2 })
    await settled(client)
    await refreshQueries(client, ['products', 'impact'], gone)
    expect(list.ask).toHaveBeenCalledTimes(2)
    expect(record.ask).toHaveBeenCalledTimes(1)
    const cache = client.getQueryCache()
    expect(cache.find({ queryKey: gone[1]! })).toBeUndefined()
    expect(cache.find({ queryKey: gone[0]! })).toBeDefined()
    record.stop()
    expect(cache.find({ queryKey: gone[0]! })).toBeUndefined()
    list.stop()
  })
})
