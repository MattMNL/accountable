import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { serverStatus } from '../api/client'
import { isOnThisComputer } from '../lib/platform'
import { ServerDownBanner } from './ServerDownBanner'

vi.mock('../lib/platform', () => ({ isOnThisComputer: vi.fn() }))

describe('ServerDownBanner', () => {
  afterEach(() => act(() => serverStatus.set(false)))

  it('shows only while the server is down', () => {
    render(<ServerDownBanner />)
    expect(screen.queryByRole('alert')).toBeNull()
    act(() => serverStatus.set(true))
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })

  it('on this computer, says to start it the same way again, and names no command', () => {
    vi.mocked(isOnThisComputer).mockReturnValue(true)
    act(() => serverStatus.set(true))
    render(<ServerDownBanner />)
    expect(screen.getByRole('alert')).toHaveTextContent('Start it again the way you started it before, then refresh this page.')
    // `npm run dev` is the team's real data, the wrong advice in local mode.
    expect(screen.getByRole('alert')).not.toHaveTextContent('npm')
  })

  it('on the web, says to wait and refresh', () => {
    vi.mocked(isOnThisComputer).mockReturnValue(false)
    act(() => serverStatus.set(true))
    render(<ServerDownBanner />)
    expect(screen.getByRole('alert')).toHaveTextContent("Accountable can't be reached right now. Wait a minute, then refresh this page.")
  })
})
