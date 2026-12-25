import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { api } from '../../api/client'
import { createQueryClient } from '../../api/queryClient'
import { serveApi } from '../../test/fetch'
import { RequireSignIn } from './RequireSignIn'
import { STORAGE_KEY, useSignedIn, type AppConfig } from './session'
import { SessionProvider } from './SessionProvider'

const LOCAL: AppConfig = { mode: 'local', supabase_url: null, publishable_key: null }
const USER = { id: 'u-1', email: 'dana@northwind.example', user_metadata: { display_name: 'Dana Ortiz' }, aud: 'authenticated' }

function savedSession(accessToken = 'saved-token') {
  const now = Math.floor(Date.now() / 1000)
  return { access_token: accessToken, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, user: USER }
}

function SignedInPage() {
  const { user, signOut } = useSignedIn()
  return (
    <>
      <h1>Deals for {user.name}</h1>
      <button type="button" onClick={() => void signOut()}>
        Sign out
      </button>
    </>
  )
}

function start() {
  const client = createQueryClient()
  render(
    <QueryClientProvider client={client}>
      <SessionProvider>
        <RequireSignIn>
          <SignedInPage />
        </RequireSignIn>
      </SessionProvider>
    </QueryClientProvider>,
  )
  return client
}

/** Answers /api/config with `config`, and the sign-in endpoints as Supabase Auth does. */
function serve(config: AppConfig | null, { password = 'right' } = {}) {
  return serveApi((url, init) => {
    if (url === '/api/config') return config ? { body: config } : { status: 500, body: 'Internal error' }
    if (url.endsWith('/auth/v1/token?grant_type=password')) {
      const body = JSON.parse(String(init?.body)) as { password: string }
      if (body.password !== password) {
        // As Supabase Auth replies, and the backend's local mode.
        return {
          status: 400,
          body: { code: 'invalid_credentials', message: 'Invalid login credentials' },
          headers: { 'X-Supabase-Api-Version': '2024-01-01' },
        }
      }
      return { body: { ...savedSession('new-token'), user: USER } }
    }
    if (url.includes('/auth/v1/logout')) return { status: 204 }
    if (url === '/api/deals') {
      const token = new Headers(init?.headers).get('Authorization')
      return token === 'Bearer new-token' || token === 'Bearer saved-token'
        ? { body: [] }
        : { status: 401, body: { detail: 'Sign in to continue.' } }
    }
    return undefined
  })
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  localStorage.clear()
})

describe('the session (AUTH-2, AUTH-4)', () => {
  it('signs in in local mode against this page’s own address, then shows the page that was asked for', async () => {
    const fetch = serve(LOCAL)
    start()
    await userEvent.type(await screen.findByLabelText(/^Email/), 'dana@northwind.example')
    await userEvent.type(screen.getByLabelText(/^Password/), 'right')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('heading', { name: 'Deals for Dana Ortiz' })).toBeInTheDocument()
    const signIn = fetch.mock.calls.find(([url]) => String(url).includes('/auth/v1/token'))!
    expect(String(signIn[0])).toBe(`${window.location.origin}/auth/v1/token?grant_type=password`)
    await expect(api.get('/api/deals')).resolves.toEqual([])
    expect(new Headers(fetch.mock.calls.at(-1)![1]?.headers).get('Authorization')).toBe('Bearer new-token')
  })

  it('in Supabase mode, signs in at Supabase with the publishable key', async () => {
    const fetch = serve({ mode: 'supabase', supabase_url: 'https://project.supabase.example', publishable_key: 'sb_publishable_test' })
    start()
    expect(screen.queryByText(/Local mode/)).not.toBeInTheDocument()
    await userEvent.type(await screen.findByLabelText(/^Email/), 'dana@northwind.example')
    await userEvent.type(screen.getByLabelText(/^Password/), 'right')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await screen.findByRole('heading', { name: 'Deals for Dana Ortiz' })
    const [url, init] = fetch.mock.calls.find(([u]) => String(u).includes('/auth/v1/token'))!
    expect(String(url)).toBe('https://project.supabase.example/auth/v1/token?grant_type=password')
    expect(new Headers(init?.headers).get('apikey')).toBe('sb_publishable_test')
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer sb_publishable_test')
    // The key a session was kept under before, so nobody is signed out by a release.
    expect(JSON.parse(localStorage.getItem('accountable-session')!)).toMatchObject({ access_token: 'new-token' })
  })

  it('keeps a path in Supabase’s address, as the backend does', async () => {
    const fetch = serve({ mode: 'supabase', supabase_url: 'https://host.example/supabase', publishable_key: 'sb_publishable_test' })
    start()
    await userEvent.type(await screen.findByLabelText(/^Email/), 'dana@northwind.example')
    await userEvent.type(screen.getByLabelText(/^Password/), 'right')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await screen.findByRole('heading', { name: 'Deals for Dana Ortiz' })
    const asked = fetch.mock.calls.map(([url]) => String(url))
    expect(asked).toContain('https://host.example/supabase/auth/v1/token?grant_type=password')
  })

  it('says when the email and password don’t match, and moves the focus to it', async () => {
    serve(LOCAL)
    start()
    await userEvent.type(await screen.findByLabelText(/^Email/), 'dana@northwind.example')
    await userEvent.type(screen.getByLabelText(/^Password/), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    const problem = await screen.findByRole('alert')
    expect(problem).toHaveTextContent("That email and password don't match. Check them and try again.")
    expect(problem).toHaveFocus()
    expect(screen.getByLabelText(/^Password/)).toHaveValue('')
  })

  it('keeps a saved session, and signing out clears the cached data', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedSession()))
    serve(LOCAL)
    const client = start()
    await screen.findByRole('heading', { name: 'Deals for Dana Ortiz' })
    client.setQueryData(['deals'], [{ id: 1 }])
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(client.getQueryData(['deals'])).toBeUndefined()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('signs out when the API refuses the token', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedSession('refused-token')))
    serve(LOCAL)
    const client = start()
    await screen.findByRole('heading', { name: 'Deals for Dana Ortiz' })
    client.setQueryData(['deals'], [{ id: 1 }])
    await expect(api.get('/api/deals')).rejects.toMatchObject({ status: 401 })
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(client.getQueryData(['deals'])).toBeUndefined()
  })

  it("says so when Accountable isn't answering, and tries again", async () => {
    serve(null)
    start()
    expect(await screen.findByRole('heading', { name: "Accountable isn't answering" })).toBeInTheDocument()
    serve(LOCAL)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('Sign in · Accountable'))
  })
})
