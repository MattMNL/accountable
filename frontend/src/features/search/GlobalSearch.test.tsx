import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { serveApi } from '../../test/fetch'
import { chooseLanguage } from '../../test/language'
import { renderWithProviders } from '../../test/render'
import { PHONE_SIZE, setWindowSize } from '../../test/screen'
import { GlobalSearch } from './GlobalSearch'

afterEach(() => vi.unstubAllGlobals())

const RESULTS = {
  organizations: [{ kind: 'organization', id: 1, name: 'Granite Peak Insurance', detail: 'Financial services' }],
  contacts: [
    { kind: 'contact', id: 2, name: 'Grace Liu', detail: 'grace.liu@halcyon.example · Halcyon Bank' },
    { kind: 'contact', id: 4, name: 'Greta Lindqvist', detail: null },
  ],
  deals: [{ kind: 'deal', id: 3, name: 'Green energy pilot', detail: 'Halcyon Bank' }],
}

function Harness() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  return (
    <>
      <p data-testid="where">{location.pathname}</p>
      <button type="button" onClick={() => setOpen(true)}>
        Open the search
      </button>
      <GlobalSearch open={open} onOpenChange={setOpen} />
    </>
  )
}

function setup() {
  const fetch = serveApi((url) => (url.startsWith('/api/search') ? { body: RESULTS } : undefined))
  const user = userEvent.setup()
  renderWithProviders(<Harness />)
  return { user, fetch }
}

describe('GlobalSearch', () => {
  it('opens with Ctrl+K', async () => {
    const { user } = setup()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.keyboard('{Control>}k{/Control}')
    expect(screen.getByRole('dialog', { name: 'Search' })).toBeInTheDocument()
    expect(screen.getByRole('combobox')).toHaveFocus()
  })

  it('opens with ⌘K', async () => {
    const { user } = setup()
    await user.keyboard('{Meta>}k{/Meta}')
    expect(screen.getByRole('dialog', { name: 'Search' })).toBeInTheDocument()
  })

  it('groups the results by kind', async () => {
    const { user, fetch } = setup()
    await user.keyboard('{Control>}k{/Control}')
    await user.keyboard('gr')
    const contacts = await screen.findByRole('group', { name: 'Contacts' })
    expect(
      within(contacts)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Grace Liugrace.liu@halcyon.example · Halcyon Bank', 'Greta Lindqvist'])
    expect(within(screen.getByRole('group', { name: 'Organizations' })).getByRole('option')).toHaveTextContent('Granite Peak Insurance')
    expect(within(screen.getByRole('group', { name: 'Deals' })).getByRole('option')).toHaveTextContent('Green energy pilot')
    // One request, after the typing stopped.
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/api/search?q=gr'])
  })

  it('asks for a name or an email, then says when nothing matches what was typed', async () => {
    serveApi((url) => (url.startsWith('/api/search') ? { body: { organizations: [], contacts: [], deals: [] } } : undefined))
    const user = userEvent.setup()
    renderWithProviders(<Harness />)
    await user.keyboard('{Control>}k{/Control}')
    expect(screen.getByText('Type a name or an email.')).toBeInTheDocument()
    await user.keyboard('zebra')
    expect(await screen.findByText('Nothing matches “zebra”.')).toBeInTheDocument()
    expect(screen.queryByText('Type a name or an email.')).toBeNull()
    expect(screen.queryByRole('option')).toBeNull()
  })

  it('has a Close button that closes it and gives the focus back', async () => {
    const { user } = setup()
    const opener = screen.getByRole('button', { name: 'Open the search' })
    await user.click(opener)
    await user.click(within(screen.getByRole('dialog', { name: 'Search' })).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(opener).toHaveFocus())
  })

  it("has a short prompt in its field on a phone, where the desktop's doesn't fit", async () => {
    setWindowSize(...PHONE_SIZE)
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Open the search' }))
    expect(screen.getByRole('combobox', { name: 'Search organizations, contacts and deals' })).toHaveAttribute('placeholder', 'Search')
  })

  it('opens a result with the arrow keys and Enter', async () => {
    const { user } = setup()
    await user.keyboard('{Control>}k{/Control}')
    await user.keyboard('gr')
    await screen.findByRole('group', { name: 'Contacts' })
    await user.keyboard('{ArrowDown}{ArrowDown}')
    expect(screen.getByRole('option', { name: /Greta Lindqvist/ })).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/contacts/4'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('names the kinds and the industries in the chosen language', async () => {
    chooseLanguage('es')
    const { user } = setup()
    await user.keyboard('{Control>}k{/Control}')
    expect(screen.getByRole('combobox', { name: 'Busca organizaciones, contactos y negocios' })).toHaveFocus()
    await user.keyboard('gr')
    const organizations = await screen.findByRole('group', { name: 'Organizaciones' })
    expect(within(organizations).getByRole('option')).toHaveTextContent('Servicios financieros')
  })

  it.each([
    ['en', 'Suggestions'],
    ['nl', 'Suggesties'],
    ['es', 'Sugerencias'],
  ] as const)('tells a screen reader the name of the list of results in "%s"', async (language, name) => {
    chooseLanguage(language)
    const { user } = setup()
    await user.keyboard('{Control>}k{/Control}')
    expect(screen.getByRole('listbox')).toHaveAccessibleName(name)
  })
})
