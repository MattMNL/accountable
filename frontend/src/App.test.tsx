import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { renderWithProviders } from './test/render'

describe('the app shell', () => {
  it('puts the skip link first and marks the open page in the sidebar', () => {
    renderWithProviders(<App />, { route: '/deals' })
    const links = screen.getAllByRole('link')
    expect(links[0]).toHaveTextContent('Skip to content')
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(nav).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Deals' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { level: 1, name: 'Deals' })).toBeInTheDocument()
  })

  it('marks none of the five pages on Settings, which the user menu opens (NAV-1)', () => {
    renderWithProviders(<App />, { route: '/settings' })
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()
    const links = within(screen.getByRole('navigation', { name: 'Main' })).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Dashboard', 'Pipeline', 'Deals', 'Contacts', 'Organizations'])
    for (const link of links) expect(link).not.toHaveAttribute('aria-current')
  })
})

describe('signed out (AUTH-2)', () => {
  const signedOut = { status: 'signed-out', mode: 'supabase', signIn: vi.fn(() => Promise.resolve(null)) } as const

  it.each(['/', '/pipeline', '/deals', '/deals/12', '/contacts/3', '/organizations', '/settings', '/no-such-page'])(
    '%s shows the sign-in screen and nothing else',
    (route) => {
      renderWithProviders(<App />, { route, session: signedOut })
      expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
      expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument()
    },
  )

  it('shows no page while the session loads', () => {
    renderWithProviders(<App />, { route: '/deals', session: { status: 'loading' } })
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
    expect(screen.queryByRole('main')).not.toBeInTheDocument()
  })
})
