import { render, type RenderOptions } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { createQueryClient } from '../api/queryClient'
import { Providers } from '../components/Providers'

/** Renders inside the same providers as the app, at an address. A rerender keeps them. */
export function renderWithProviders(ui: ReactElement, { route = '/', ...options }: RenderOptions & { route?: string } = {}) {
  const client = createQueryClient()
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <MemoryRouter initialEntries={[route]}>
        <Providers client={client}>{children}</Providers>
      </MemoryRouter>
    )
  }
  return { ...render(ui, { wrapper: Wrapper, ...options }), client }
}
