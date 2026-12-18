// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, errorMessage, serverStatus } from './client'

function reply(status: number, body: unknown, type = 'application/json'): Response {
  const text = typeof body === 'string' ? body : JSON.stringify(body)
  return new Response(status === 204 ? null : text, { status, headers: { 'content-type': type } })
}

function serve(...replies: (Response | Error)[]) {
  const fetch = vi.fn()
  for (const r of replies) {
    if (r instanceof Error) fetch.mockRejectedValueOnce(r)
    else fetch.mockResolvedValueOnce(r)
  }
  vi.stubGlobal('fetch', fetch)
  return fetch
}

afterEach(() => {
  vi.unstubAllGlobals()
  serverStatus.set(false)
})

describe('the API client', () => {
  it('sends and reads JSON', async () => {
    const fetch = serve(reply(201, { id: 7 }))
    await expect(api.post('/api/organizations', { name: 'Halcyon Bank' })).resolves.toEqual({ id: 7 })
    const [path, init] = fetch.mock.calls[0]!
    expect(path).toBe('/api/organizations')
    expect(init).toMatchObject({ method: 'POST', body: '{"name":"Halcyon Bank"}' })
  })

  it('reads nothing from a 204', async () => {
    serve(reply(204, ''))
    await expect(api.delete('/api/deals/1')).resolves.toBeUndefined()
  })

  it('carries the field errors of a 422', async () => {
    serve(reply(422, { errors: { name: 'Enter a name.' } }))
    const error = await api.post('/api/organizations', {}).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 422, errors: { name: 'Enter a name.' }, message: 'Enter a name.' })
  })

  it('carries the existing record of a 409', async () => {
    const duplicate = {
      kind: 'organization',
      id: 3,
      name: 'Halcyon Bank',
      field: 'name',
      message: 'Another organization already has this name: Halcyon Bank.',
    }
    serve(reply(409, { errors: { name: duplicate.message }, duplicate }))
    const error = (await api.post('/api/organizations', {}).catch((e: unknown) => e)) as ApiError
    expect(error.duplicate).toEqual(duplicate)
    expect(error.serverDown).toBe(false)
  })

  it('reads a 404', async () => {
    serve(reply(404, { detail: 'Deal not found.' }))
    await expect(api.get('/api/deals/99')).rejects.toMatchObject({ status: 404, message: 'Deal not found.' })
    expect(serverStatus.isDown()).toBe(false)
  })

  it('notices when the server is down, and when it is back', async () => {
    serve(new TypeError('Failed to fetch'), reply(502, 'Bad gateway', 'text/plain'), reply(500, '', 'text/plain'), reply(200, []))
    await expect(api.get('/api/deals')).rejects.toMatchObject({ serverDown: true })
    expect(serverStatus.isDown()).toBe(true)
    await expect(api.get('/api/deals')).rejects.toMatchObject({ serverDown: true, status: 502 })
    await expect(api.get('/api/deals')).rejects.toMatchObject({ serverDown: true, status: 500 })
    await expect(api.get('/api/deals')).resolves.toEqual([])
    expect(serverStatus.isDown()).toBe(false)
  })

  it("doesn't count the app's own 500 as the server being down", async () => {
    serve(reply(500, { detail: 'Internal Server Error' }))
    await expect(api.get('/api/deals')).rejects.toMatchObject({ serverDown: false, status: 500 })
    expect(serverStatus.isDown()).toBe(false)
  })

  it('tells listeners when it changes', () => {
    const listener = vi.fn()
    const stop = serverStatus.subscribe(listener)
    serverStatus.set(true)
    serverStatus.set(true)
    serverStatus.set(false)
    stop()
    serverStatus.set(true)
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it("words a failure the server explained in the server's words, and any other failure in general ones", () => {
    expect(errorMessage(new ApiError(409, 'Another organization already has this name: Halcyon Bank.'))).toBe(
      'Another organization already has this name: Halcyon Bank.',
    )
    expect(errorMessage(new TypeError('Failed to fetch'))).toBe('Something went wrong. Try again.')
  })
})
