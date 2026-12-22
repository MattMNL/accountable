// Who's signed in (AUTH-2, AUTH-4). supabase-js signs in, keeps the session in this browser,
// refreshes it and signs out. In local mode the backend answers the same Supabase Auth
// endpoints for the test user (AUTH-6, Decision 30), so the code here is the same in both modes.
import { createClient, isAuthRetryableFetchError, type AuthError, type SupabaseClient, type User } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'

/** What `/api/config` gives, the one route open while signed out (Decision 31). */
export type AppConfig = {
  mode: 'supabase' | 'local'
  supabase_url: string | null
  publishable_key: string | null
}

export type SignedInUser = { id: string; email: string | null; name: string }

/** The session as the pages see it. */
export type Session =
  | { status: 'loading' }
  | { status: 'unavailable'; retry: () => void }
  | { status: 'signed-out'; mode: AppConfig['mode']; signIn: (email: string, password: string) => Promise<string | null> }
  | { status: 'signed-in'; user: SignedInUser; signOut: () => Promise<void> }

/** Where supabase-js keeps the session in this browser. */
export const STORAGE_KEY = 'accountable-session'

/** The local test user (AUTH-6). Local mode runs only on this computer (Decision 30). */
export const TEST_USER = { email: 'test@example.com', password: 'accountable' } as const

export const MESSAGES = {
  wrongPassword: "That email and password don't match. Check them and try again.",
  unconfirmed: 'This email address isn’t confirmed yet. Ask whoever added you to confirm it in Supabase.',
  unreachable: "Accountable can't reach the sign-in service. Check your internet connection and try again.",
  other: "Accountable couldn't sign you in. Try again.",
} as const

export async function loadConfig(): Promise<AppConfig> {
  const response = await fetch('/api/config', { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`/api/config replied ${response.status}.`)
  return (await response.json()) as AppConfig
}

// One client per address: React runs effects twice while developing, and two clients on one
// storage key would compete to refresh the same session.
const clients = new Map<string, SupabaseClient>()

/** The Supabase client: Supabase's address in Supabase mode, and this page's own in local mode,
 * where the backend answers /auth/v1. */
export function authClient(config: AppConfig): SupabaseClient {
  const url = config.supabase_url ?? window.location.origin
  // Local mode has no key, but supabase-js needs one to send.
  const key = config.publishable_key ?? 'local'
  const name = `${url} ${key}`
  let client = clients.get(name)
  if (!client) {
    client = createClient(url, key, {
      auth: { storageKey: STORAGE_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    })
    clients.set(name, client)
  }
  return client
}

/** Detail 26: the display name set on the person in Supabase, or else the part of their email
 * before the @. The backend names them the same way. */
export function nameFor(user: Pick<User, 'email' | 'user_metadata'>): string {
  const metadata: Record<string, unknown> = user.user_metadata ?? {}
  for (const key of ['display_name', 'full_name', 'name']) {
    const value = metadata[key]
    if (typeof value === 'string' && value.trim()) return value.trim().slice(0, 120)
  }
  const local = (user.email ?? '').split('@')[0]?.trim()
  return local ? local.slice(0, 120) : 'Someone'
}

export function signedInUser(user: User): SignedInUser {
  return { id: user.id, email: user.email ?? null, name: nameFor(user) }
}

/** The words to show when signing in fails. */
export function signInMessage(error: AuthError): string {
  if (isAuthRetryableFetchError(error)) return MESSAGES.unreachable
  if (error.code === 'invalid_credentials') return MESSAGES.wrongPassword
  if (error.code === 'email_not_confirmed') return MESSAGES.unconfirmed
  return MESSAGES.other
}

export const SessionContext = createContext<Session>({ status: 'loading' })

export function useSession(): Session {
  return useContext(SessionContext)
}

/** The signed-in person. Only for what's drawn inside RequireSignIn. */
export function useSignedIn(): Extract<Session, { status: 'signed-in' }> {
  const session = useSession()
  if (session.status !== 'signed-in') throw new Error('useSignedIn is only for pages drawn after sign-in.')
  return session
}
