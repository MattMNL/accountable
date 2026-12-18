import { screen } from '@testing-library/react'
import type { FieldErrors } from 'react-hook-form'
import { describe, expect, it } from 'vitest'
import type { Duplicate } from '../../api/types'
import { renderWithProviders } from '../../test/render'
import { fieldError } from './fieldError'

type Values = { name: string; email: string }

const DUPLICATE: Duplicate = {
  kind: 'contact',
  id: 12,
  name: 'Grace Liu',
  field: 'email',
  message: 'Another contact has this email: Grace Liu.',
}

const ERRORS: FieldErrors<Values> = { name: { type: 'too_small', message: 'Enter a name.' } }

describe('fieldError', () => {
  it("gives the duplicate's message, with its link, on the field the duplicate is about", () => {
    renderWithProviders(<p>{fieldError(ERRORS, 'email', DUPLICATE)}</p>)
    expect(screen.getByRole('paragraph')).toHaveTextContent('Another contact has this email: Grace Liu.')
    expect(screen.getByRole('link', { name: 'Grace Liu' })).toHaveAttribute('href', '/contacts/12')
  })

  it("gives a field's own message, and nothing for a field without one", () => {
    expect(fieldError(ERRORS, 'name', DUPLICATE)).toBe('Enter a name.')
    expect(fieldError(ERRORS, 'email', null)).toBeUndefined()
  })
})
