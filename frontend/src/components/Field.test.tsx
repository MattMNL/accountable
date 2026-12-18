import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Field, Input, Select, Textarea } from './Field'

describe('Field', () => {
  it('ties its label, Required, hint and error to the control', () => {
    render(
      <Field label="Name" required hint="As it appears on invoices." error="Enter a name.">
        {(control) => <Input {...control} />}
      </Field>,
    )
    const input = screen.getByRole('textbox', { name: /^Name/ })
    expect(screen.getByText('Required')).toBeInTheDocument()
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAttribute('aria-required', 'true')
    expect(input).toHaveAccessibleDescription('Enter a name. As it appears on invoices.')
  })

  it('leaves out what it is not given', () => {
    render(
      <>
        <Field label="Notes">{(control) => <Textarea {...control} />}</Field>
        <Field label="Industry" error="Choose one from the list.">
          {(control) => (
            <Select {...control}>
              <option value="">None</option>
            </Select>
          )}
        </Field>
      </>,
    )
    const notes = screen.getByRole('textbox', { name: 'Notes' })
    expect(notes).not.toHaveAttribute('aria-invalid')
    expect(notes).not.toHaveAttribute('aria-describedby')
    expect(screen.queryByText('Required')).toBeNull()
    expect(screen.getByRole('combobox', { name: 'Industry' })).toHaveAccessibleDescription('Choose one from the list.')
  })
})
