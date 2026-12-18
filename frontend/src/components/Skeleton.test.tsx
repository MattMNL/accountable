import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Loading, SkeletonBlock, SkeletonLines, SkeletonRows } from './Skeleton'

describe('the loading skeletons', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('show nothing for a quick load, and the grey shapes once it takes more than 300 ms', () => {
    render(
      <Loading label="Loading the deal">
        <SkeletonBlock width="40%" height={20} radius={8} />
      </Loading>,
    )
    expect(screen.queryByRole('status')).toBeNull()
    act(() => vi.advanceTimersByTime(300))
    expect(screen.getByRole('status', { name: 'Loading the deal' })).toBeInTheDocument()
  })

  it('draw lines of text and the rows of a table, each named for screen readers', () => {
    render(
      <>
        <SkeletonLines lines={2} label="Loading the notes" />
        <SkeletonRows rows={3} columns={4} />
        <SkeletonLines />
      </>,
    )
    act(() => vi.advanceTimersByTime(300))
    expect(screen.getByRole('status', { name: 'Loading the notes' })).toBeInTheDocument()
    expect(screen.getAllByRole('status', { name: 'Loading' })).toHaveLength(2)
  })
})
