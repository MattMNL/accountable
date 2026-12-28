import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Duplicate } from '../api/types'
import { problem } from '../lib/problems'
import { chooseLanguage } from '../test/language'
import { renderWithProviders } from '../test/render'
import { DuplicateMessage } from './DuplicateMessage'

const DUPLICATE: Duplicate = {
  kind: 'organization',
  id: 4,
  name: 'Halcyon Bank',
  field: 'name',
  message: 'Another organization already has this name: Halcyon Bank.',
}

describe('DuplicateMessage', () => {
  it("links the existing record's name where the message gives it", () => {
    const { container } = renderWithProviders(<DuplicateMessage duplicate={DUPLICATE} />)
    expect(container).toHaveTextContent('Another organization already has this name: Halcyon Bank.')
    expect(screen.getByRole('link', { name: 'Halcyon Bank' })).toHaveAttribute('href', '/organizations/4')
  })

  it('is in the chosen language, with the name linked wherever it comes', () => {
    const message = problem('name_in_use', { name: 'Harbor & Finch' })
    const { container } = renderWithProviders(<DuplicateMessage duplicate={{ ...DUPLICATE, name: 'Harbor & Finch', message }} />)
    expect(container).toHaveTextContent('Another organization already has this name: Harbor & Finch.')
    chooseLanguage('es')
    expect(container).toHaveTextContent('Otra organización ya tiene este nombre: Harbor & Finch.')
    expect(screen.getByRole('link', { name: 'Harbor & Finch' })).toHaveAttribute('href', '/organizations/4')
  })

  it.each([
    ['en', 'An archived product already has this name: name. Restore it, or use another name.'],
    ['nl', 'Een gearchiveerd product heeft deze naam al: name. Zet het terug, of gebruik een andere naam.'],
    ['es', 'Un producto archivado ya tiene este nombre: name. Restáuralo o usa otro nombre.'],
  ] as const)('links the name by its place in the text, for an archived product called "name" too, in "%s"', (language, text) => {
    chooseLanguage(language)
    const message = problem('archived_product_name_in_use', { name: 'name' })
    const { container } = renderWithProviders(
      <DuplicateMessage duplicate={{ kind: 'product', id: 7, name: 'name', field: 'name', message }} />,
    )
    expect(container).toHaveTextContent(text)
    const link = screen.getByRole('link', { name: 'name' })
    expect(link).toHaveAttribute('href', '/products/7')
    // The words before the link are the ones before the name's own place.
    expect(link.previousSibling?.textContent).toBe(text.slice(0, text.indexOf(': name') + 2))
    expect(link.nextSibling?.textContent).toMatch(/^\. \S/)
  })

  it("adds the linked name after a message that doesn't give it, in our words or the server's", () => {
    const coded = { ...DUPLICATE, message: problem('choose_from_list') }
    const { container: known } = renderWithProviders(<DuplicateMessage duplicate={coded} />)
    expect(known).toHaveTextContent('Choose one from the list. Halcyon Bank')

    const duplicate = { ...DUPLICATE, kind: 'contact' as const, id: 12, name: 'Grace Liu', message: 'Another contact has this email.' }
    const { container } = renderWithProviders(<DuplicateMessage duplicate={duplicate} />)
    expect(container).toHaveTextContent('Another contact has this email. Grace Liu')
    expect(screen.getByRole('link', { name: 'Grace Liu' })).toHaveAttribute('href', '/contacts/12')
  })
})
