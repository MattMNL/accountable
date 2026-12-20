// @vitest-environment node
import { QueryObserver } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from './client'
import { createQueryClient } from './queryClient'

/** Runs one query with the app's settings, and resolves once it has failed for good. */
async function failures(fail: () => never) {
  const client = createQueryClient()
  const queryFn = vi.fn(async () => fail())
  // No wait between tries, so the test doesn't sit through the backoff.
  const observer = new QueryObserver(client, { queryKey: ['probe'], queryFn, retryDelay: 0 })
  const stop = observer.subscribe(() => {})
  await vi.waitFor(() => expect(observer.getCurrentResult().isError).toBe(true))
  stop()
  return queryFn.mock.calls.length
}

describe('createQueryClient', () => {
  it('tries a request once more when it fails without an answer, as when the network drops', async () => {
    expect(
      await failures(() => {
        throw new TypeError('Failed to fetch')
      }),
    ).toBe(2)
  })

  it("doesn't try again when the server has answered, since it would answer the same", async () => {
    expect(
      await failures(() => {
        throw new ApiError(404, 'Not found.')
      }),
    ).toBe(1)
  })
})
