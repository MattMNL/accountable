// @vitest-environment node
import { QueryClient } from '@tanstack/react-query'
import { expect, it } from 'vitest'
import { keys, refreshAfterChange } from './api'

it('refreshes the products and what the top bar’s search found, and nothing of the CRM’s', async () => {
  const client = new QueryClient()
  const affected = [keys.products(), keys.product(3), ['search', 'training']]
  const others = [['organizations'], ['deals'], ['dashboard']]
  for (const key of [...affected, ...others]) client.setQueryData(key, [])
  await refreshAfterChange(client)
  const isStale = (key: readonly unknown[]) => client.getQueryState(key)?.isInvalidated
  expect(affected.map(isStale)).toEqual([true, true, true])
  expect(others.map(isStale)).toEqual([false, false, false])
})
