import type { SupabaseClient } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { connectAuth } from '../../api/client'
import {
  authClient,
  loadConfig,
  SessionContext,
  signedInUser,
  signInProblem,
  type AppConfig,
  type Session,
  type SignedInUser,
} from './session'

type State =
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'ready'; config: AppConfig; client: SupabaseClient; user: SignedInUser | null }

/** Loads `/api/config`, starts supabase-js and follows the session (AUTH-2). Signing out, or the
 * API refusing the token, clears the cached data, so the next person sees none of it (AUTH-4). */
export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let stopped = false
    let unsubscribe = () => {}
    loadConfig().then(
      (config) => {
        if (stopped) return
        const client = authClient(config)
        connectAuth({
          token: async () => (await client.auth.getSession()).data.session?.access_token ?? null,
          refused: () => void client.auth.signOut({ scope: 'local' }),
        })
        // Fires at once with the saved session, if any, then on each sign-in, refresh and sign-out.
        const { data } = client.auth.onAuthStateChange((event, session) => {
          if (event === 'SIGNED_OUT') queryClient.clear()
          setState({ status: 'ready', config, client, user: session ? signedInUser(session.user) : null })
        })
        unsubscribe = () => data.subscription.unsubscribe()
      },
      () => {
        if (!stopped) setState({ status: 'unavailable' })
      },
    )
    return () => {
      stopped = true
      unsubscribe()
    }
  }, [queryClient, attempt])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])

  const session = useMemo((): Session => {
    if (state.status === 'loading') return { status: 'loading' }
    if (state.status === 'unavailable') return { status: 'unavailable', retry }
    const { client, config, user } = state
    if (!user) {
      return {
        status: 'signed-out',
        mode: config.mode,
        signIn: async (email, password) => {
          const { error } = await client.auth.signInWithPassword({ email: email.trim(), password })
          return error ? signInProblem(error) : null
        },
      }
    }
    return {
      status: 'signed-in',
      user,
      signOut: async () => {
        const { error } = await client.auth.signOut({ scope: 'local' })
        if (error) throw error
      },
    }
  }, [state, retry])

  return <SessionContext value={session}>{children}</SessionContext>
}
