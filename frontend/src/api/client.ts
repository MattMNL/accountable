// The fetch wrapper. It sends and reads JSON, turns error replies into an ApiError, and
// notices when the server can't be reached (Decision 19).
import type { Duplicate } from './types'

export class ApiError extends Error {
  readonly status: number
  /** Field errors from a 422 or 409, in the words the user sees. */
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

const DOWN_MESSAGE = 'Accountable has stopped running.'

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

async function readError(response: Response): Promise<ApiError> {
  const body: unknown = isJson(response) ? await response.json().catch(() => null) : null
  const data = (body ?? {}) as { errors?: Record<string, string>; duplicate?: Duplicate; detail?: unknown }
  const errors = data.errors ?? {}
  const message = Object.values(errors)[0] ?? (typeof data.detail === 'string' ? data.detail : `The server replied ${response.status}.`)
  return new ApiError(response.status, message, { errors, duplicate: data.duplicate })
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
    throw new ApiError(0, DOWN_MESSAGE, { serverDown: true })
  }
  if (isServerDownReply(response)) {
    serverStatus.set(true)
    throw new ApiError(response.status, DOWN_MESSAGE, { serverDown: true })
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

/** The words to show for a failed request that isn't about a field. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return 'Something went wrong. Try again.'
}
