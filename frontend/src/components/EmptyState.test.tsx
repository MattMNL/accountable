import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EmptyState } from './EmptyState'

describe('EmptyState', () => {
  it('says why the list is empty, with a way forward', () => {
    render(
      <EmptyState message="No deals yet.">
        <button type="button">Add deal</button>
      </EmptyState>,
    )
    expect(screen.getByText('No deals yet.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add deal' })).toBeInTheDocument()
  })

  it('fits in a panel when compact', () => {
    render(<EmptyState message='No contacts match "smith".' compact />)
    expect(screen.getByText('No contacts match "smith".')).toBeInTheDocument()
  })
})
