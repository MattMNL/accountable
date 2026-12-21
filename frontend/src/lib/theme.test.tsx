import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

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

const root = document.documentElement

describe('the colour mode', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
    delete root.dataset.theme
    root.style.removeProperty('color-scheme')
  })

  it('starts in light mode when nothing is saved', async () => {
    const { useTheme } = await loadTheme()
    function Shown() {
      return <p>{useTheme().theme}</p>
    }
    render(<Shown />)
    expect(screen.getByText('light')).toBeInTheDocument()
  })

  it("starts in light mode when the saved value isn't light or dark", async () => {
    localStorage.setItem('accountable-theme', 'blue')
    const { useTheme } = await loadTheme()
    function Shown() {
      return <p>{useTheme().theme}</p>
    }
    render(<Shown />)
    expect(screen.getByText('light')).toBeInTheDocument()
  })

  it('starts in dark mode when dark is saved', async () => {
    localStorage.setItem('accountable-theme', 'dark')
    const { useTheme } = await loadTheme()
    function Shown() {
      const { theme, canRemember } = useTheme()
      return <p>{`${theme}, ${canRemember ? 'remembered' : 'forgotten'}`}</p>
    }
    render(<Shown />)
    expect(screen.getByText('dark, remembered')).toBeInTheDocument()
  })

  it('saves dark mode and sets data-theme="dark" on the page when it is turned on, and saves light and removes it when turned off', async () => {
    const { setTheme } = await loadTheme()
    setTheme('dark')
    expect(localStorage.getItem('accountable-theme')).toBe('dark')
    expect(root).toHaveAttribute('data-theme', 'dark')
    expect(root.style.colorScheme).toBe('dark')

    setTheme('light')
    expect(localStorage.getItem('accountable-theme')).toBe('light')
    expect(root).not.toHaveAttribute('data-theme')
    expect(root.style.colorScheme).toBe('')
  })

  it('updates a component that uses it when the mode changes', async () => {
    const { setTheme, useTheme } = await loadTheme()
    function Shown() {
      return <p>{useTheme().theme}</p>
    }
    render(<Shown />)
    expect(screen.getByText('light')).toBeInTheDocument()
    act(() => setTheme('dark'))
    expect(screen.getByText('dark')).toBeInTheDocument()
    act(() => setTheme('light'))
    expect(screen.getByText('light')).toBeInTheDocument()
  })

  it("starts in light mode when the browser blocks site data, still changes the mode, and says it can't be remembered", async () => {
    blockSiteData()
    const { setTheme, useTheme } = await loadTheme()
    function Shown() {
      const { theme, canRemember } = useTheme()
      return <p>{`${theme}, ${canRemember ? 'remembered' : 'forgotten'}`}</p>
    }
    render(<Shown />)
    expect(screen.getByText('light, forgotten')).toBeInTheDocument()
    act(() => setTheme('dark'))
    expect(screen.getByText('dark, forgotten')).toBeInTheDocument()
    expect(root).toHaveAttribute('data-theme', 'dark')
  })
})
