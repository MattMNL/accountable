import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/** theme.ts reads the saved choice once, as the page loads, so each test loads it afresh. */
async function loadTheme() {
  vi.resetModules()
  return import('./theme')
}

/** As a browser that blocks site data: every use of localStorage throws. */
function blockSiteData() {
  const refuse = () => {
    throw new DOMException('The operation is insecure.', 'SecurityError')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)
}

/** The device's light or dark setting, which a test can change as a person would. jsdom has no
 * matchMedia of its own. */
function fakeDevice(dark: boolean) {
  const listeners = new Set<() => void>()
  const media = {
    get matches() {
      return dark
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => media),
  )
  return {
    turn(next: 'dark' | 'light') {
      dark = next === 'dark'
      for (const listener of listeners) listener()
    },
    listeners,
  }
}

function Shown({ useTheme }: { useTheme: () => { choice: string; theme: string; canRemember: boolean } }) {
  const { choice, theme, canRemember } = useTheme()
  return <p>{`${choice}: ${theme}, ${canRemember ? 'remembered' : 'forgotten'}`}</p>
}

const root = document.documentElement

describe('the theme', () => {
  beforeEach(() => {
    fakeDevice(false)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    localStorage.clear()
    delete root.dataset.theme
    root.style.removeProperty('color-scheme')
  })

  it('follows the device when nothing is saved', async () => {
    fakeDevice(true)
    const { useTheme } = await loadTheme()
    render(<Shown useTheme={useTheme} />)
    expect(screen.getByText('system: dark, remembered')).toBeInTheDocument()
  })

  it('follows the device when the saved value is none of the three', async () => {
    localStorage.setItem('accountable-theme', 'blue')
    const { useTheme } = await loadTheme()
    render(<Shown useTheme={useTheme} />)
    expect(screen.getByText('system: light, remembered')).toBeInTheDocument()
  })

  it.each([
    ['light', true, 'light: light, remembered'],
    ['dark', false, 'dark: dark, remembered'],
    ['system', true, 'system: dark, remembered'],
  ])('starts with %s when it was saved, whatever the device says', async (saved, deviceDark, expected) => {
    fakeDevice(deviceDark)
    localStorage.setItem('accountable-theme', saved)
    const { useTheme } = await loadTheme()
    render(<Shown useTheme={useTheme} />)
    expect(screen.getByText(expected)).toBeInTheDocument()
  })

  it('saves each choice and shows it on the page', async () => {
    const device = fakeDevice(true)
    const { setTheme } = await loadTheme()
    setTheme('light')
    expect(localStorage.getItem('accountable-theme')).toBe('light')
    expect(root).not.toHaveAttribute('data-theme')
    expect(root.style.colorScheme).toBe('')

    setTheme('dark')
    expect(localStorage.getItem('accountable-theme')).toBe('dark')
    expect(root).toHaveAttribute('data-theme', 'dark')
    expect(root.style.colorScheme).toBe('dark')

    device.turn('light')
    setTheme('system')
    expect(localStorage.getItem('accountable-theme')).toBe('system')
    expect(root).not.toHaveAttribute('data-theme')
  })

  it('updates a component that uses it when the theme changes', async () => {
    const { setTheme, useTheme } = await loadTheme()
    render(<Shown useTheme={useTheme} />)
    expect(screen.getByText('system: light, remembered')).toBeInTheDocument()
    act(() => setTheme('dark'))
    expect(screen.getByText('dark: dark, remembered')).toBeInTheDocument()
    act(() => setTheme('light'))
    expect(screen.getByText('light: light, remembered')).toBeInTheDocument()
  })

  it('follows the device as it changes while System is chosen, and not otherwise', async () => {
    const device = fakeDevice(false)
    const { followTheDevice, setTheme, useTheme } = await loadTheme()
    const stop = followTheDevice()
    render(<Shown useTheme={useTheme} />)

    act(() => device.turn('dark'))
    expect(screen.getByText('system: dark, remembered')).toBeInTheDocument()
    expect(root).toHaveAttribute('data-theme', 'dark')
    act(() => device.turn('light'))
    expect(screen.getByText('system: light, remembered')).toBeInTheDocument()
    expect(root).not.toHaveAttribute('data-theme')

    act(() => setTheme('light'))
    act(() => device.turn('dark'))
    expect(screen.getByText('light: light, remembered')).toBeInTheDocument()
    expect(root).not.toHaveAttribute('data-theme')

    stop()
    expect(device.listeners.size).toBe(0)
  })

  it('does nothing to follow in a browser without matchMedia', async () => {
    vi.stubGlobal('matchMedia', undefined)
    const { followTheDevice, useTheme } = await loadTheme()
    expect(() => followTheDevice()()).not.toThrow()
    render(<Shown useTheme={useTheme} />)
    expect(screen.getByText('system: light, remembered')).toBeInTheDocument()
  })

  it("follows the device when the browser blocks site data, still changes the theme, and says it can't be remembered", async () => {
    fakeDevice(true)
    blockSiteData()
    const { setTheme, useTheme } = await loadTheme()
    render(<Shown useTheme={useTheme} />)
    expect(screen.getByText('system: dark, forgotten')).toBeInTheDocument()
    act(() => setTheme('light'))
    expect(screen.getByText('light: light, forgotten')).toBeInTheDocument()
    expect(root).not.toHaveAttribute('data-theme')
  })
})
