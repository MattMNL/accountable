import { vi } from 'vitest'

type Reply = { status?: number; body?: unknown; headers?: Record<string, string> } | undefined
type Handler = (url: string, init: RequestInit | undefined) => Reply | Promise<Reply>

/** Answers the page's requests in a test. A handler returns a reply, or undefined for a 404, and can take its time. */
export function serveApi(handler: Handler) {
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString()
    const reply = (await handler(url, init)) ?? { status: 404, body: { detail: 'Not found.' } }
    const status = reply.status ?? 200
    return new Response(status === 204 ? null : JSON.stringify(reply.body ?? null), {
      status,
      headers: { 'content-type': 'application/json', ...reply.headers },
    })
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}
