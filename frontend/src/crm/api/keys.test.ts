// @vitest-environment node
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { keys, refreshAfterChange } from './keys'

function watch(client: QueryClient, queryKey: readonly unknown[], queryFn: () => Promise<unknown>) {
  return new QueryObserver(client, { queryKey, queryFn }).subscribe(() => {})
}

async function settled(client: QueryClient) {
  await vi.waitFor(() => expect(client.isFetching()).toBe(0))
}

describe('refreshAfterChange', () => {
  it("refreshes the lists after a delete, but doesn't ask for the deleted record again", async () => {
    const client = new QueryClient()
    const record = vi.fn(async () => ({ id: 3 }))
    const counts = vi.fn(async () => ({ activities: 2 }))
    const list = vi.fn(async () => [])
    const stopRecord = watch(client, keys.deal(3), record)
    const stopCounts = watch(client, keys.impact('deal', 3), counts)
    const stopList = watch(client, keys.deals(), list)
    await settled(client)

    await refreshAfterChange(client, 'deal', { removed: { kind: 'deal', id: 3 } })
    expect(list).toHaveBeenCalledTimes(2)
    expect(record).toHaveBeenCalledTimes(1)
    expect(counts).toHaveBeenCalledTimes(1)

    // The page that showed it keeps its copy until it goes, then the copy is dropped.
    const cache = client.getQueryCache()
    expect(cache.find({ queryKey: keys.deal(3) })).toBeDefined()
    stopRecord()
    stopCounts()
    expect(cache.find({ queryKey: keys.deal(3) })).toBeUndefined()
    expect(cache.find({ queryKey: keys.impact('deal', 3) })).toBeUndefined()
    stopList()
  })

  it("drops a deleted record's queries at once when nothing shows them", async () => {
    const client = new QueryClient()
    client.setQueryData(keys.contact(12), { id: 12 })
    client.setQueryData(keys.timeline('contact', 12), { entries: [] })
    await refreshAfterChange(client, 'contact', { removed: { kind: 'contact', id: 12 } })
    const cache = client.getQueryCache()
    expect(cache.find({ queryKey: keys.contact(12) })).toBeUndefined()
    expect(cache.find({ queryKey: keys.timeline('contact', 12) })).toBeUndefined()
  })

  it('refreshes only timelines, delete counts and the dashboard after an activity changes', async () => {
    const client = new QueryClient()
    const timeline = vi.fn(async () => ({ entries: [] }))
    const list = vi.fn(async () => [])
    const stops = [watch(client, keys.timeline('deal', 3), timeline), watch(client, keys.deals(), list)]
    await settled(client)
    await refreshAfterChange(client, 'activity')
    expect(timeline).toHaveBeenCalledTimes(2)
    expect(list).toHaveBeenCalledTimes(1)
    for (const stop of stops) stop()
  })
})
