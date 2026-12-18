import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Money } from './Money'

describe('Money', () => {
  it('shows whole dollars with commas', () => {
    render(
      <>
        <Money value={48500} />
        <Money value={1250000} className="total" />
      </>,
    )
    expect(screen.getByText('$48,500')).toBeInTheDocument()
    expect(screen.getByText('$1,250,000')).toBeInTheDocument()
  })
})
