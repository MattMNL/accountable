import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '../../auth/session'
import { chooseLanguage } from '../../test/language'
import { renderWithProviders, SIGNED_IN } from '../../test/render'
import { UserMenu } from './UserMenu'

const TEST_USER = { id: '00000000-0000-4000-8000-000000000001', email: 'test@example.com', name: 'Test User' }

const BLOCKED_HINT = 'Your browser blocks site data, so this lasts until you reload. Allow site data for Accountable to keep it.'

/** The menu as a new page load finds it: the theme is read from what's saved, once. */
async function renderAfterLoad(session: Session = SIGNED_IN) {
  vi.resetModules()
  const [{ UserMenu: LoadedMenu }, { renderWithProviders: loadedRender }] = await Promise.all([
    import('./UserMenu'),
    import('../../test/render'),
  ])
  loadedRender(<LoadedMenu />, { session })
}

/** The address of the page that's open. */
function Address() {
  return <p>{useLocation().pathname}</p>
}

function menuButton() {
  return screen.getByRole('button', { name: 'TU, signed in as Test User' })
}

async function openMenu(user = userEvent.setup()) {
  await user.click(menuButton())
  return screen.getByRole('menu', { name: 'TU, signed in as Test User' })
}

function themeItem(name: string) {
  return within(screen.getByRole('group', { name: 'Theme' })).getByRole('menuitemradio', { name })
}

function languageItems(group = 'Language') {
  return within(screen.getByRole('group', { name: group })).getAllByRole('menuitemradio')
}

/** The languages the menu ticks. */
function ticked(group?: string) {
  return languageItems(group)
    .filter((item) => item.getAttribute('aria-checked') === 'true')
    .map((item) => item.textContent)
}

describe('the user menu', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
    delete document.documentElement.dataset.theme
    document.documentElement.style.removeProperty('color-scheme')
  })

  it('shows your initials on its button, and your name and email inside', async () => {
    renderWithProviders(<UserMenu />)
    expect(menuButton()).toHaveTextContent('TU')
    expect(menuButton()).toHaveAttribute('aria-haspopup', 'menu')
    const menu = await openMenu()
    expect(within(menu).getByText('Test User')).toBeInTheDocument()
    expect(within(menu).getByText('test@example.com')).toBeInTheDocument()
  })

  it('leaves out the email for someone who has none', async () => {
    renderWithProviders(<UserMenu />, {
      session: { status: 'signed-in', user: { id: 'x', email: null, name: 'Sam Reyes' }, signOut: () => Promise.resolve() },
    })
    expect(screen.getByRole('button', { name: 'SR, signed in as Sam Reyes' })).toHaveTextContent('SR')
    await userEvent.setup().click(screen.getByRole('button', { name: 'SR, signed in as Sam Reyes' }))
    const menu = screen.getByRole('menu', { name: 'SR, signed in as Sam Reyes' })
    expect(within(menu).queryByText(/@/)).not.toBeInTheDocument()
  })

  it('offers Light, Dark and System, with System ticked when nothing is saved', async () => {
    renderWithProviders(<UserMenu />)
    const menu = await openMenu()
    const group = within(menu).getByRole('group', { name: 'Theme' })
    expect(
      within(group)
        .getAllByRole('menuitemradio')
        .map((item) => item.textContent),
    ).toEqual(['Light', 'Dark', 'System'])
    expect(themeItem('System')).toHaveAttribute('aria-checked', 'true')
    expect(themeItem('Light')).toHaveAttribute('aria-checked', 'false')
    expect(themeItem('Dark')).toHaveAttribute('aria-checked', 'false')
  })

  it('changes the theme, saves it and ticks it', async () => {
    const user = userEvent.setup()
    renderWithProviders(<UserMenu />)
    await openMenu(user)
    await user.click(themeItem('Dark'))
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(localStorage.getItem('accountable-theme')).toBe('dark')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()

    await openMenu(user)
    expect(themeItem('Dark')).toHaveAttribute('aria-checked', 'true')
    await user.click(themeItem('Light'))
    expect(document.documentElement).not.toHaveAttribute('data-theme')
    expect(localStorage.getItem('accountable-theme')).toBe('light')
  })

  it('works by keyboard: Enter opens it, the arrow keys move, and Enter chooses', async () => {
    const user = userEvent.setup()
    renderWithProviders(<UserMenu />)
    menuButton().focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('menu', { name: 'TU, signed in as Test User' })).toBeInTheDocument()
    expect(themeItem('Light')).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(themeItem('Dark')).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(menuButton()).toHaveFocus()
  })

  it('opens on a tap when the finger lifts, and not as it lands, so a swipe can start on it (A11Y-7)', async () => {
    const user = userEvent.setup()
    renderWithProviders(<UserMenu />)
    await user.pointer({ keys: '[TouchA>]', target: menuButton() })
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    await user.pointer({ keys: '[/TouchA]', target: menuButton() })
    expect(screen.getByRole('menu', { name: 'TU, signed in as Test User' })).toBeInTheDocument()
    await user.pointer({ keys: '[TouchA]', target: themeItem('Dark') })
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('ticks the saved theme on a new page load', async () => {
    localStorage.setItem('accountable-theme', 'dark')
    await renderAfterLoad()
    await openMenu()
    expect(themeItem('Dark')).toHaveAttribute('aria-checked', 'true')
  })

  it("still changes the theme when the browser blocks site data, and says it can't remember the choice", async () => {
    const refuse = () => {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)
    await renderAfterLoad()
    const user = userEvent.setup()
    const menu = await openMenu(user)
    expect(within(menu).getByText(BLOCKED_HINT)).toBeInTheDocument()
    expect(themeItem('Dark')).toHaveAccessibleDescription(BLOCKED_HINT)
    expect(screen.getByRole('menuitemradio', { name: 'Nederlands' })).toHaveAccessibleDescription(BLOCKED_HINT)
    await user.click(themeItem('Dark'))
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    await openMenu(user)
    await user.click(screen.getByRole('menuitemradio', { name: 'Nederlands' }))
    expect(screen.getByRole('button', { name: 'TU, ingelogd als Test User' })).toBeInTheDocument()
  })

  it('offers System and each language in its own words, marked with its language, with System ticked at first (LANG-2)', async () => {
    renderWithProviders(<UserMenu />)
    await openMenu()
    expect(languageItems().map((item) => [item.textContent, item.querySelector('[lang]')?.getAttribute('lang')])).toEqual([
      ['System', undefined],
      ['English', 'en'],
      ['Nederlands', 'nl'],
      ['Español', 'es'],
    ])
    expect(ticked()).toEqual(['System'])
  })

  it('changes the language, saves it, ticks it and gives the focus back to its button', async () => {
    const user = userEvent.setup()
    renderWithProviders(<UserMenu />)
    await openMenu(user)
    await user.click(screen.getByRole('menuitemradio', { name: 'Nederlands' }))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(localStorage.getItem('accountable-language')).toBe('nl')
    const button = screen.getByRole('button', { name: 'TU, ingelogd als Test User' })
    expect(button).toHaveFocus()

    await user.click(button)
    expect(ticked('Taal')).toEqual(['Nederlands'])
    expect(
      within(screen.getByRole('group', { name: 'Thema' }))
        .getAllByRole('menuitemradio')
        .map((item) => item.textContent),
    ).toEqual(['Licht', 'Donker', 'Systeem'])
    expect(screen.getByRole('menuitem', { name: 'Uitloggen' })).toBeInTheDocument()
  })

  it('changes while it is open, as when the browser changes its languages', async () => {
    renderWithProviders(<UserMenu />)
    await openMenu()
    chooseLanguage('es')
    expect(screen.getByRole('menuitem', { name: 'Cerrar sesión' })).toBeInTheDocument()
    expect(ticked('Idioma')).toEqual(['Español'])
  })

  it('has a link to the settings above "Sign out", which opens them and closes the menu (SET-1)', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <>
        <UserMenu />
        <Address />
      </>,
      { route: '/deals' },
    )
    const menu = await openMenu(user)
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['Settings', 'Sign out'])
    const settings = within(menu).getByRole('menuitem', { name: 'Settings' })
    expect(settings).toHaveAttribute('href', '/settings')
    await user.click(settings)
    expect(screen.getByText('/settings')).toBeInTheDocument()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('opens the settings by keyboard', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <>
        <UserMenu />
        <Address />
      </>,
      { route: '/deals' },
    )
    menuButton().focus()
    await user.keyboard('{Enter}{End}{ArrowUp}')
    expect(screen.getByRole('menuitem', { name: 'Settings' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByText('/settings')).toBeInTheDocument()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(menuButton()).toHaveFocus()
  })

  it('signs out', async () => {
    const signOut = vi.fn(() => Promise.resolve())
    const user = userEvent.setup()
    renderWithProviders(<UserMenu />, { session: { status: 'signed-in', user: TEST_USER, signOut } })
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }))
    expect(signOut).toHaveBeenCalledOnce()
  })
})
