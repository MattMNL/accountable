// The fetch wrapper. It sends and reads JSON, turns error replies into an ApiError, and
// notices when the server can't be reached (Decision 19).
import { problem, problemText, serverProblem, type ServerCode } from '../lib/problems'
import type { Duplicate } from './types'

/** A request that failed. Its message is a problem, which `problemText` puts into words (Decision 43). */
export class ApiError extends Error {
  readonly status: number
  /** The problem with each field, from a 422 or 409. */
  readonly errors: Record<string, string>
  readonly duplicate: Duplicate | undefined
  /** True when the server couldn't be reached at all. */
  readonly serverDown: boolean

  constructor(
    status: number,
    message: string,
    options: { errors?: Record<string, string>; duplicate?: Duplicate; serverDown?: boolean } = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = options.errors ?? {}
    this.duplicate = options.duplicate
    this.serverDown = options.serverDown ?? false
  }
}

// --- Whether the server can be reached -----------------------------------------------------

let serverDown = false
const listeners = new Set<() => void>()

export const serverStatus = {
  isDown: (): boolean => serverDown,
  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  set(down: boolean): void {
    if (down === serverDown) return
    serverDown = down
    for (const listener of listeners) listener()
  },
}

const DOWN = problem('server_down')

// --- Who's signed in (AUTH-1) --------------------------------------------------------------

type Auth = {
  /** The signed-in person's access token, refreshed when it's about to expire. */
  token: () => Promise<string | null>
  /** Called when the API refuses the token: the session is over, so the page signs out. */
  refused: () => void
}

let auth: Auth = { token: () => Promise.resolve(null), refused: () => {} }

/** The session gives the client its token, and hears when the API refuses it. */
export function connectAuth(next: Auth): void {
  auth = next
}

function isJson(response: Response): boolean {
  return (response.headers.get('content-type') ?? '').includes('application/json')
}

/** A 502 or 504, or a 500 or 503 that isn't JSON, comes from Vite's proxy or Render, not from
 * the app. The app's own 503 says it can't reach Supabase to check a sign-in (AUTH-1). */
export function isServerDownReply(response: Response): boolean {
  if ([502, 504].includes(response.status)) return true
  return [500, 503].includes(response.status) && !isJson(response)
}

/** What the server says is wrong: its English words, and their codes (Decision 43). */
type ErrorReply = {
  errors?: Record<string, string>
  codes?: Record<string, ServerCode>
  duplicate?: Duplicate
  detail?: unknown
  code?: ServerCode
}

async function readError(response: Response): Promise<ApiError> {
  const body: unknown = isJson(response) ? await response.json().catch(() => null) : null
  const { errors: words = {}, codes = {}, duplicate, detail, code } = (body ?? {}) as ErrorReply
  const errors = Object.fromEntries(Object.entries(words).map(([field, message]) => [field, serverProblem(message, codes[field])]))
  const whole = typeof detail === 'string' ? serverProblem(detail, code) : problem('server_replied', { status: response.status })
  return new ApiError(response.status, Object.values(errors)[0] ?? whole, {
    errors,
    duplicate: duplicate && { ...duplicate, message: serverProblem(duplicate.message, codes[duplicate.field]) },
  })
}

async function headers(hasBody: boolean): Promise<Record<string, string>> {
  const token = await auth.token()
  return {
    Accept: 'application/json',
    ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers: await headers(body !== undefined),
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    serverStatus.set(true)
    throw new ApiError(0, DOWN, { serverDown: true })
  }
  if (isServerDownReply(response)) {
    serverStatus.set(true)
    throw new ApiError(response.status, DOWN, { serverDown: true })
  }
  serverStatus.set(false)
  if (response.status === 401) auth.refused()
  if (!response.ok) throw await readError(response)
  if (response.status === 204) return undefined as unknown as T
  return (await response.json()) as T
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: (path: string) => request<void>('DELETE', path),
}

/** What's wrong when a request failed: the problem to keep until it's drawn, so that it changes with the language. */
export function errorProblem(error: unknown): string {
  return error instanceof ApiError ? error.message : problem('went_wrong')
}

/** The words to show for a failed request that isn't about a field, in the language as it is now. */
export function errorMessage(error: unknown): string {
  return problemText(errorProblem(error))
}
