import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GlobalSearch } from '../../crm/search/GlobalSearch'
import { serveApi } from '../../test/fetch'
import { renderWithProviders } from '../../test/render'
import { PHONE_SIZE, setWindowSize, TABLET_SIZE } from '../../test/screen'
import { AppShell } from './AppShell'

function renderShell(route = '/pipeline') {
  serveApi(() => ({ body: { organizations: [], contacts: [], deals: [] } }))
  renderWithProviders(
    <Routes>
      <Route element={<AppShell Search={GlobalSearch} />}>
        <Route path="/" element={<h1>Dashboard page</h1>} />
        <Route path="/pipeline" element={<h1>Pipeline page</h1>} />
      </Route>
    </Routes>,
    { route },
  )
}

describe('AppShell', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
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

  it.each([
    ['a phone', PHONE_SIZE],
    ['a tablet', TABLET_SIZE],
  ])('keeps one set of five links on %s, with the open page marked', (_name, [width, height]) => {
    setWindowSize(width, height)
    renderShell()
    expect(screen.getAllByRole('navigation')).toHaveLength(1)
    const links = within(screen.getByRole('navigation', { name: 'Main' })).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Dashboard', 'Pipeline', 'Deals', 'Contacts', 'Organizations'])
    expect(links.filter((link) => link.getAttribute('aria-current') === 'page').map((link) => link.textContent)).toEqual(['Pipeline'])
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

  it('has the user menu at the right of the top bar, and no theme switch in the sidebar', () => {
    renderShell()
    const bar = screen.getByRole('banner')
    const search = within(bar).getByRole('button', { name: /Search organizations, contacts and deals/ })
    const menu = within(bar).getByRole('button', { name: 'TU, signed in as Test User' })
    expect(search.compareDocumentPosition(menu) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
  })
})
