import { screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

// The entry point only puts the app in the page. The app itself, and the session and providers
// around it, have tests of their own, and loading them all here would take seconds.
vi.mock('./App', () => ({ App: () => <h1>The app</h1> }))
vi.mock('./features/auth/SessionProvider', () => ({
  SessionProvider: ({ children }: { children: ReactNode }) => <div data-testid="session">{children}</div>,
}))
vi.mock('./components/Providers', () => ({
  Providers: ({ children }: { children: ReactNode }) => <div data-testid="providers">{children}</div>,
}))

afterEach(() => {
  // Each test loads the entry point afresh, as a page load would.
  vi.resetModules()
  document.body.innerHTML = ''
})

describe('the entry point', () => {
  it("starts the app, inside the session, in the page's #root element", async () => {
    document.body.innerHTML = '<div id="root"></div>'
    await import('./main')
    const app = await screen.findByRole('heading', { name: 'The app' })
    expect(screen.getByTestId('session')).toContainElement(app)
    expect(screen.getByTestId('providers')).toContainElement(screen.getByTestId('session'))
    expect(document.getElementById('root')).toContainElement(app)
  })

  it('stops with a clear error on a page without a #root element', async () => {
    await expect(import('./main')).rejects.toThrow('The page has no #root element.')
  })
})
