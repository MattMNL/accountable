import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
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

  it('keeps a browser from offering a person\'s name where asked to, which Safari only does for an id with "search" in it', () => {
    render(
      <>
        <Field label="Name" autoFill="off">
          {(control) => <Input {...control} />}
        </Field>
        <Field label="Notes">{(control) => <Textarea {...control} />}</Field>
      </>,
    )
    const name = screen.getByRole('textbox', { name: 'Name' })
    expect(name).toHaveAttribute('autocomplete', 'off')
    expect(name.id).toMatch(/search/)
    expect(screen.getByRole('textbox', { name: 'Notes' }).id).not.toMatch(/search/)
  })

  it('comes into view as a whole, and then its error, when one appears on the field that has the focus, and on no other', () => {
    const seen = vi.spyOn(Element.prototype, 'scrollIntoView')
    const show = (error?: string) => (
      <>
        <Field label="Name" error={error}>
          {(control) => <Input {...control} />}
        </Field>
        <Field label="Website" error={error}>
          {(control) => <Input {...control} />}
        </Field>
      </>
    )
    const { rerender } = render(show())
    const name = screen.getByRole('textbox', { name: 'Name' })
    name.focus()
    rerender(show('Fill this in.'))
    expect(seen.mock.calls).toEqual([[{ block: 'nearest' }], [{ block: 'nearest' }]])
    const [field, error] = seen.mock.contexts as HTMLElement[]
    expect(field).toContainElement(name)
    expect(field).toContainElement(screen.getByText('Name'))
    expect(error).toBe(screen.getAllByText('Fill this in.')[0]!.closest('p'))
    seen.mockRestore()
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
