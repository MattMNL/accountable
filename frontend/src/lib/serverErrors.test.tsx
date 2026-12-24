import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { describe, expect, it } from 'vitest'
import { ApiError } from '../api/client'
import { problemText } from './problems'
import { showServerErrors, type SaveProblem } from './serverErrors'

type Values = { name: string; email: string }

/** A form whose save fails with `error`. */
function ContactForm({ error }: { error: unknown }) {
  const form = useForm<Values>({ defaultValues: { name: '', email: '' } })
  const [problem, setProblem] = useState<SaveProblem | null>(null)
  const { errors } = form.formState
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        setProblem(showServerErrors(error, form, ['name', 'email']))
      }}
    >
      <label>
        Name
        <input {...form.register('name')} />
      </label>
      {errors.name ? <p>{errors.name.message}</p> : null}
      <label>
        Email
        <input {...form.register('email')} />
      </label>
      {errors.email ? <p>{errors.email.message}</p> : null}
      {problem?.general ? <p role="alert">{problemText(problem.general)}</p> : null}
      {problem?.duplicate ? (
        <p>
          Already in Accountable: {problem.duplicate.name} ({problem.duplicate.message})
        </p>
      ) : null}
      <button type="submit">Save</button>
    </form>
  )
}

async function save(error: unknown) {
  render(<ContactForm error={error} />)
  await userEvent.setup().click(screen.getByRole('button', { name: 'Save' }))
}

describe('showServerErrors', () => {
  it("puts the server's messages under their fields and moves the focus to the first of them", async () => {
    await save(new ApiError(422, 'Enter a name.', { errors: { email: 'Enter an email like name@company.com.', name: 'Enter a name.' } }))
    expect(screen.getByText('Enter a name.')).toBeInTheDocument()
    expect(screen.getByText('Enter an email like name@company.com.')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it("shows a message about a field the form doesn't have above the form", async () => {
    await save(new ApiError(422, 'Choose one from the list.', { errors: { stage: 'Choose one from the list.' } }))
    expect(screen.getByRole('alert')).toHaveTextContent('Choose one from the list.')
  })

  it('names the record that already has this email', async () => {
    const duplicate = { kind: 'contact', id: 4, name: 'Grace Liu', field: 'email', message: 'A contact already has this email.' } as const
    await save(
      new ApiError(409, 'A contact already has this email.', { errors: { email: 'A contact already has this email.' }, duplicate }),
    )
    expect(screen.getByText('Already in Accountable: Grace Liu (A contact already has this email.)')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveFocus()
  })

  it("shows the server's own words when it names no field", async () => {
    await save(new ApiError(404, 'This deal is no longer here.'))
    expect(screen.getByRole('alert')).toHaveTextContent('This deal is no longer here.')
  })

  it('says the app has stopped when the server cannot be reached', async () => {
    await save(new ApiError(0, 'Accountable has stopped running.', { serverDown: true, errors: { name: 'Enter a name.' } }))
    expect(screen.getByRole('alert')).toHaveTextContent('Accountable has stopped running.')
    expect(screen.queryByText('Enter a name.')).toBeNull()
  })

  it('asks to try again after an error that is not from the server', async () => {
    await save(new TypeError('Failed to fetch'))
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong. Try again.')
  })
})
