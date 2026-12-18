import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDebounced } from './useDebounced'

function Settled({ value }: { value: string }) {
  return <p>Searching for {useDebounced(value, 300) || 'nothing'}</p>
}

describe('useDebounced', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('passes a value on once it has stayed the same for the wait', () => {
    const { rerender } = render(<Settled value="" />)
    rerender(<Settled value="hal" />)
    act(() => vi.advanceTimersByTime(200))
    rerender(<Settled value="halcyon" />)
    act(() => vi.advanceTimersByTime(200))
    // "hal" never stayed long enough to be passed on.
    expect(screen.getByText('Searching for nothing')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(100))
    expect(screen.getByText('Searching for halcyon')).toBeInTheDocument()
  })
})
