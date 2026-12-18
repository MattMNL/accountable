import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PageHeader } from './PageHeader'

describe('PageHeader', () => {
  it('shows the title with the line above it, the facts, the way back and the actions, and names the tab', () => {
    render(
      <PageHeader
        title="Halcyon Bank"
        accent="Organization"
        facts={<p>2 contacts</p>}
        back={<a href="/organizations">Organizations</a>}
        actions={<button type="button">Edit</button>}
      />,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Halcyon Bank' })).toBeInTheDocument()
    expect(screen.getByText('Organization')).toBeInTheDocument()
    expect(screen.getByText('2 contacts')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Organizations' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
    expect(document.title).toBe('Halcyon Bank · Accountable')
  })

  it('shows the title alone when that is all it has', () => {
    const { container } = render(<PageHeader title="Deals" />)
    expect(container).toHaveTextContent(/^Deals$/)
  })
})
