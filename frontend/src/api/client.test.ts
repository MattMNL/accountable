import { afterEach, describe, expect, it, vi } from 'vitest'
import { problemText } from '../lib/problems'
import { chooseLanguage } from '../test/language'
import { api, ApiError, connectAuth, errorMessage, serverStatus } from './client'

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
  connectAuth({ token: () => Promise.resolve(null), refused: () => {} })
})

describe('the API client', () => {
  it('sends and reads JSON', async () => {
    const fetch = serve(reply(201, { id: 7 }))
    await expect(api.post('/api/organizations', { name: 'Halcyon Bank' })).resolves.toEqual({ id: 7 })
    const [path, init] = fetch.mock.calls[0]!
    expect(path).toBe('/api/organizations')
    expect(init).toMatchObject({ method: 'POST', body: '{"name":"Halcyon Bank"}' })
  })

  it("sends the signed-in person's token, and nothing when no one is", async () => {
    const fetch = serve(reply(200, []), reply(200, []))
    await api.get('/api/deals')
    expect(fetch.mock.calls[0]![1].headers).not.toHaveProperty('Authorization')
    connectAuth({ token: () => Promise.resolve('the-token'), refused: () => {} })
    await api.get('/api/deals')
    expect(fetch.mock.calls[1]![1].headers).toEqual({ Accept: 'application/json', Authorization: 'Bearer the-token' })
  })

  it('signs out when the API refuses the token', async () => {
    const refused = vi.fn()
    connectAuth({ token: () => Promise.resolve('an-old-token'), refused })
    serve(reply(401, { detail: 'Sign in to continue.' }), reply(404, { detail: 'Deal not found.' }))
    await expect(api.get('/api/deals')).rejects.toMatchObject({ status: 401, message: 'Sign in to continue.' })
    expect(refused).toHaveBeenCalledTimes(1)
    await expect(api.get('/api/deals/9')).rejects.toMatchObject({ status: 404 })
    expect(refused).toHaveBeenCalledTimes(1)
  })

  it("doesn't count the app's own 503, when it can't reach Supabase, as the server being down", async () => {
    serve(
      reply(503, { detail: "Accountable can't reach Supabase to check your sign-in. Try again in a minute." }),
      reply(503, 'Unavailable', 'text/html'),
    )
    await expect(api.get('/api/deals')).rejects.toMatchObject({ status: 503, serverDown: false })
    expect(serverStatus.isDown()).toBe(false)
    await expect(api.get('/api/deals')).rejects.toMatchObject({ status: 503, serverDown: true })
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

  it("keeps the server's code and its values, to put into words in any language (Decision 43)", async () => {
    const words = 'Another contact already uses this email: Harbor & Finch.'
    serve(
      reply(409, {
        errors: { email: words },
        codes: { email: { code: 'email_in_use', name: 'Harbor & Finch' } },
        duplicate: { kind: 'contact', id: 4, name: 'Harbor & Finch', field: 'email', message: words },
      }),
      reply(422, { errors: { name: 'Use 5,000 characters or fewer.' }, codes: { name: { code: 'too_long', limit: 5000 } } }),
      reply(404, { detail: 'Deal not found.', code: { code: 'deal_not_found' } }),
      reply(418, 'Teapot', 'text/plain'),
      reply(422, { errors: { name: 'Choose a colour.' }, codes: { name: { code: 'choose_colour' } } }),
    )
    const failed = async () => (await api.get('/api/deals').catch((e: unknown) => e)) as ApiError
    const [inUse, tooLong, missing, unread, unknown] = [await failed(), await failed(), await failed(), await failed(), await failed()]

    expect(errorMessage(inUse)).toBe(words)
    expect(problemText(inUse.duplicate!.message)).toBe(words)
    expect([tooLong, missing, unread, unknown].map(errorMessage)).toEqual([
      'Use 5,000 characters or fewer.',
      'Deal not found.',
      'The server replied 418.',
      'Choose a colour.',
    ])
    chooseLanguage('nl')
    expect(problemText(inUse.errors.email!)).toBe('Een ander contact gebruikt dit e-mailadres al: Harbor & Finch.')
    expect([tooLong, missing, unread, unknown].map(errorMessage)).toEqual([
      'Gebruik maximaal 5.000 tekens.',
      'Deal niet gevonden.',
      'De server antwoordde 418.',
      'Choose a colour.',
    ])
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
