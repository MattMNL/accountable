import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import { Button, IconButton } from './Button'

const ICON = <svg aria-hidden="true" />

describe('Button', () => {
  it('is a plain button unless told to submit, so it never sends a form by surprise', async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault())
    renderWithProviders(
      <form onSubmit={(event) => onSubmit(event.nativeEvent as SubmitEvent)}>
        <Button variant="danger" size="small" icon={ICON}>
          Delete
        </Button>
        <Button type="submit" variant="primary">
          Save
        </Button>
      </form>,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onSubmit).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledOnce()
  })
})

describe('IconButton', () => {
  it('has a name for screen readers and shows its tooltip when it has the focus', async () => {
    renderWithProviders(<IconButton label="Edit Halcyon Bank" tooltip="Edit" icon={ICON} />)
    await userEvent.setup().tab()
    expect(screen.getByRole('button', { name: 'Edit Halcyon Bank' })).toHaveFocus()
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Edit')
  })

  it('uses its name as the tooltip when it has no other', async () => {
    const onClick = vi.fn()
    renderWithProviders(<IconButton label="Delete" tone="danger" icon={ICON} onClick={onClick} />)
    const user = userEvent.setup()
    await user.tab()
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Delete')
    await user.keyboard('{Enter}')
    expect(onClick).toHaveBeenCalledOnce()
  })
})
