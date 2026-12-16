import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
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
})
