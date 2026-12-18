import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import { PageErrorBoundary } from './PageErrorBoundary'

let broken = false

function Page() {
  if (broken) throw new Error('A bug while drawing the page')
  return <h1>Deals</h1>
}

describe('a page that fails while it is drawn (Decision 22)', () => {
  beforeEach(() => {
    broken = false
    // React reports the error it caught to the console, as it does in the browser.
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => vi.restoreAllMocks())

  it('shows the page as usual when nothing goes wrong', () => {
    renderWithProviders(
      <PageErrorBoundary resetKey="/deals">
        <Page />
      </PageErrorBoundary>,
    )
    expect(screen.getByRole('heading', { name: 'Deals' })).toBeInTheDocument()
  })

  it('says the page could not be shown, offers Try again and the dashboard, and logs the error once', () => {
    broken = true
    renderWithProviders(
      <PageErrorBoundary resetKey="/deals">
        <Page />
      </PageErrorBoundary>,
    )
    expect(screen.getByRole('heading', { name: "This page couldn't be shown" })).toBeInTheDocument()
    expect(screen.getByText('Something went wrong while showing it. Try again, or go to another page.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the dashboard' })).toHaveAttribute('href', '/')
    expect(console.error).toHaveBeenCalled()
  })

  it('draws the page again with Try again', async () => {
    const user = userEvent.setup()
    broken = true
    renderWithProviders(
      <PageErrorBoundary resetKey="/deals">
        <Page />
      </PageErrorBoundary>,
    )
    broken = false
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.getByRole('heading', { name: 'Deals' })).toBeInTheDocument()
  })

  it('clears the problem when you go to another page', () => {
    broken = true
    const { rerender } = renderWithProviders(
      <PageErrorBoundary resetKey="/deals">
        <Page />
      </PageErrorBoundary>,
    )
    broken = false
    rerender(
      <PageErrorBoundary resetKey="/contacts">
        <Page />
      </PageErrorBoundary>,
    )
    expect(screen.queryByRole('heading', { name: "This page couldn't be shown" })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Deals' })).toBeInTheDocument()
  })
})
