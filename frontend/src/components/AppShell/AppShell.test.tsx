import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GlobalSearch } from '../../crm/search/GlobalSearch'
import { serveApi } from '../../test/fetch'
import { renderWithProviders } from '../../test/render'
import { PHONE_SIZE, setWindowSize, TABLET_SIZE } from '../../test/screen'
import { AppShell } from './AppShell'

function renderShell(route = '/pipeline') {
  serveApi(() => ({ body: { organizations: [], contacts: [], deals: [], products: [] } }))
  return renderWithProviders(
    <Routes>
      <Route element={<AppShell Search={GlobalSearch} />}>
        <Route path="/" element={<h1>Dashboard page</h1>} />
        <Route path="/pipeline" element={<h1>Pipeline page</h1>} />
        <Route path="/products" element={<h1>Products page</h1>} />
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
    ).toEqual(['Dashboard', 'Pipeline', 'Deals', 'Contacts', 'Organizations', 'Products'])
    expect(within(nav).getByRole('link', { name: 'Pipeline' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current')
  })

  it.each([
    ['a phone', PHONE_SIZE],
    ['a tablet', TABLET_SIZE],
  ])('keeps one set of six links on %s, with the open page marked', (_name, [width, height]) => {
    setWindowSize(width, height)
    renderShell()
    expect(screen.getAllByRole('navigation')).toHaveLength(1)
    const links = within(screen.getByRole('navigation', { name: 'Main' })).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Dashboard', 'Pipeline', 'Deals', 'Contacts', 'Organizations', 'Products'])
    expect(links.filter((link) => link.getAttribute('aria-current') === 'page').map((link) => link.textContent)).toEqual(['Pipeline'])
  })

  it('brings the tab of the page that opens into view, on a phone too narrow for all six (NAV-1)', async () => {
    setWindowSize(320, 640)
    // jsdom lays nothing out: each tab is 60 px wide, after 4 px of room, in a bar of 320 px. So the last one is 44 px
    // out of view, and 48 with the ring of the focus around it.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const tabs = [...document.querySelectorAll('nav[aria-label="Main"] a')]
      const bar = document.querySelector('aside')!
      const place = tabs.indexOf(this)
      return place < 0 ? new DOMRect(0, 0, 320, 56) : new DOMRect(4 + place * 60 - bar.scrollLeft, 0, 60, 48)
    })
    const user = userEvent.setup()
    renderShell('/')
    const bar = screen.getByRole('navigation', { name: 'Main' }).closest('aside')!
    expect(bar.scrollLeft).toBe(0)
    await user.click(screen.getByRole('link', { name: 'Products' }))
    expect(bar.scrollLeft).toBe(48)
    // A tab that's already whole leaves the bar where it is, and one before it brings it back.
    await user.click(screen.getByRole('link', { name: 'Pipeline' }))
    expect(bar.scrollLeft).toBe(48)
    await user.click(screen.getByRole('link', { name: 'Dashboard' }))
    expect(bar.scrollLeft).toBe(0)
  })

  it('brings the tab that takes the focus whole into view, whichever page is open (A11Y-2)', () => {
    setWindowSize(320, 640)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const place = [...document.querySelectorAll('nav[aria-label="Main"] a')].indexOf(this)
      const scrolled = document.querySelector('aside')!.scrollLeft
      return place < 0 ? new DOMRect(0, 0, 320, 56) : new DOMRect(4 + place * 60 - scrolled, 0, 60, 48)
    })
    renderShell('/pipeline')
    const bar = screen.getByRole('navigation', { name: 'Main' }).closest('aside')!
    expect(bar.scrollLeft).toBe(0)
    act(() => screen.getByRole('link', { name: 'Products' }).focus())
    expect(bar.scrollLeft).toBe(48)
    act(() => screen.getByRole('link', { name: 'Dashboard' }).focus())
    expect(bar.scrollLeft).toBe(0)
  })

  it('leaves the links alone on a tablet, where the rail has room for them', () => {
    setWindowSize(...TABLET_SIZE)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this.matches('aside') ? new DOMRect(0, 0, 88, 800) : new DOMRect(60, 0, 60, 56)
    })
    renderShell('/products')
    const rail = screen.getByRole('navigation', { name: 'Main' }).closest('aside')!
    expect(rail.scrollLeft).toBe(0)
    act(() => screen.getByRole('link', { name: 'Deals' }).focus())
    expect(rail.scrollLeft).toBe(0)
  })

  it('brings the open tab into view again when the bar gets narrower, as when the phone is turned', () => {
    let resized = () => {}
    const disconnect = vi.fn()
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resized = callback
        }
        observe() {}
        disconnect = disconnect
      },
    )
    let width = 568
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const place = [...document.querySelectorAll('nav[aria-label="Main"] a')].indexOf(this)
      const scrolled = document.querySelector('aside')!.scrollLeft
      return place < 0 ? new DOMRect(0, 0, width, 56) : new DOMRect(4 + place * 60 - scrolled, 0, 60, 48)
    })
    setWindowSize(568, 320)
    const { unmount } = renderShell('/products')
    const bar = screen.getByRole('navigation', { name: 'Main' }).closest('aside')!
    expect(bar.scrollLeft).toBe(0)
    width = 320
    resized()
    expect(bar.scrollLeft).toBe(48)
    unmount()
    expect(disconnect).toHaveBeenCalled()
  })

  it('goes to another page from the main links', async () => {
    renderShell()
    await userEvent.setup().click(screen.getByRole('link', { name: 'Accountable' }))
    expect(screen.getByRole('heading', { name: 'Dashboard page' })).toBeInTheDocument()
  })

  it('opens the search from the bar at the top, which shows Ctrl K away from a Mac', async () => {
    renderShell()
    const search = screen.getByRole('button', { name: /Search organizations, contacts, deals and products/ })
    expect(search).toHaveAttribute('aria-keyshortcuts', 'Control+K')
    expect(search).toHaveTextContent('Ctrl K')
    await userEvent.setup().click(search)
    expect(screen.getByRole('dialog', { name: 'Search' })).toBeInTheDocument()
  })

  it('shows ⌘K on a Mac', () => {
    vi.stubGlobal('navigator', { ...navigator, platform: 'MacIntel' })
    renderShell()
    const search = screen.getByRole('button', { name: /Search organizations, contacts, deals and products/ })
    expect(search).toHaveAttribute('aria-keyshortcuts', 'Meta+K')
    expect(search).toHaveTextContent('⌘K')
  })

  it('has the user menu at the right of the top bar, and no theme switch in the sidebar', () => {
    renderShell()
    const bar = screen.getByRole('banner')
    const search = within(bar).getByRole('button', { name: /Search organizations, contacts, deals and products/ })
    const menu = within(bar).getByRole('button', { name: 'TU, signed in as Test User' })
    expect(search.compareDocumentPosition(menu) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
  })
})
