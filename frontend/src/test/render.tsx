import { render, type RenderOptions } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { createQueryClient } from '../api/queryClient'
import { Providers } from '../components/Providers'
import { SessionContext, type Session } from '../features/auth/session'

/** The test user, signed in (AUTH-6), as every page is drawn in the tests unless they say otherwise. */
export const SIGNED_IN: Session = {
  status: 'signed-in',
  user: { id: '00000000-0000-4000-8000-000000000001', email: 'test@example.com', name: 'Test User' },
  signOut: () => Promise.resolve(),
}

/** Renders inside the same providers as the app, at an address, signed in unless a session is
 * given. A rerender keeps them. */
export function renderWithProviders(
  ui: ReactElement,
  { route = '/', session = SIGNED_IN, ...options }: RenderOptions & { route?: string; session?: Session } = {},
) {
  const client = createQueryClient()
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <MemoryRouter initialEntries={[route]}>
        <Providers client={client}>
          <SessionContext value={session}>{children}</SessionContext>
        </Providers>
      </MemoryRouter>
    )
  }
  return { ...render(ui, { wrapper: Wrapper, ...options }), client }
}
