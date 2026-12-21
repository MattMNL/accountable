import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { serveApi } from '../../test/fetch'
import { renderWithProviders } from '../../test/render'
import { AppShell } from './AppShell'

function renderShell(route = '/pipeline', shell = { AppShell, renderWithProviders }) {
  serveApi(() => ({ body: { organizations: [], contacts: [], deals: [] } }))
  shell.renderWithProviders(
    <Routes>
      <Route element={<shell.AppShell />}>
        <Route path="/" element={<h1>Dashboard page</h1>} />
        <Route path="/pipeline" element={<h1>Pipeline page</h1>} />
      </Route>
    </Routes>,
    { route },
  )
}

/** The shell as a new page load finds it: the colour mode is read from what's saved, once. */
async function renderShellAfterLoad() {
  vi.resetModules()
  const [{ AppShell: LoadedShell }, { renderWithProviders: loadedRender }] = await Promise.all([
    import('./AppShell'),
    import('../../test/render'),
  ])
  renderShell('/pipeline', { AppShell: LoadedShell, renderWithProviders: loadedRender })
}

function darkModeSwitch() {
  return screen.getByRole('switch', { name: 'Dark mode' })
}

describe('AppShell', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
    delete document.documentElement.dataset.theme
    document.documentElement.style.removeProperty('color-scheme')
  })

  it('shows the page in the main area, with a link to skip to it and the main links beside it', () => {
    renderShell()
    expect(within(screen.getByRole('main')).getByRole('heading', { name: 'Pipeline page' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main')
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Dashboard', 'Pipeline', 'Deals', 'Contacts', 'Organizations'])
    expect(within(nav).getByRole('link', { name: 'Pipeline' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current')
  })

  it('goes to another page from the main links', async () => {
    renderShell()
    await userEvent.setup().click(screen.getByRole('link', { name: 'Accountable' }))
    expect(screen.getByRole('heading', { name: 'Dashboard page' })).toBeInTheDocument()
  })

  it('opens the search from the bar at the top, which shows Ctrl K away from a Mac', async () => {
    renderShell()
    const search = screen.getByRole('button', { name: /Search organizations, contacts and deals/ })
    expect(search).toHaveAttribute('aria-keyshortcuts', 'Control+K')
    expect(search).toHaveTextContent('Ctrl K')
    await userEvent.setup().click(search)
    expect(screen.getByRole('dialog', { name: 'Search' })).toBeInTheDocument()
  })

  it('shows ⌘K on a Mac', () => {
    vi.stubGlobal('navigator', { ...navigator, platform: 'MacIntel' })
    renderShell()
    const search = screen.getByRole('button', { name: /Search organizations, contacts and deals/ })
    expect(search).toHaveAttribute('aria-keyshortcuts', 'Meta+K')
    expect(search).toHaveTextContent('⌘K')
  })

  it('has a switch labelled Dark mode below the main links, off at first', () => {
    renderShell()
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(darkModeSwitch()).not.toBeChecked()
    expect(nav.compareDocumentPosition(darkModeSwitch()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(document.documentElement).not.toHaveAttribute('data-theme')
  })

  it('turns dark mode on when the switch is clicked, and off again', async () => {
    const user = userEvent.setup()
    renderShell()
    await user.click(darkModeSwitch())
    expect(darkModeSwitch()).toBeChecked()
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    await user.click(darkModeSwitch())
    expect(darkModeSwitch()).not.toBeChecked()
    expect(document.documentElement).not.toHaveAttribute('data-theme')
  })

  it('turns dark mode on with Space on the switch, and off again', async () => {
    const user = userEvent.setup()
    renderShell()
    darkModeSwitch().focus()
    await user.keyboard(' ')
    expect(darkModeSwitch()).toBeChecked()
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    await user.keyboard(' ')
    expect(darkModeSwitch()).not.toBeChecked()
    expect(document.documentElement).not.toHaveAttribute('data-theme')
  })

  it('starts with the switch on when dark mode was saved', async () => {
    localStorage.setItem('accountable-theme', 'dark')
    await renderShellAfterLoad()
    expect(darkModeSwitch()).toBeChecked()
  })

  it("still turns dark mode on when the browser blocks site data, and says it can't remember the choice", async () => {
    const refuse = () => {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)
    await renderShellAfterLoad()
    expect(darkModeSwitch()).not.toBeChecked()
    expect(darkModeSwitch()).toHaveAccessibleDescription(
      'Your browser blocks site data, so this lasts until you reload. Allow site data for Accountable to keep it.',
    )
    await userEvent.setup().click(darkModeSwitch())
    expect(darkModeSwitch()).toBeChecked()
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  })
})
