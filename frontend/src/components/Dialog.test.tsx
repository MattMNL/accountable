import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import { Dialog, DialogFooter } from './Dialog'

function AddDeal({ description }: { description?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Add deal
      </button>
      <Dialog open={open} onOpenChange={setOpen} title="Add deal" description={description} size="narrow">
        <label>
          Name
          <input />
        </label>
        <DialogFooter>
          <button type="button">Save</button>
        </DialogFooter>
      </Dialog>
    </>
  )
}

describe('Dialog', () => {
  it('has its title and description, starts on its first field and closes with Close (A11Y-5)', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AddDeal description="It starts in New." />)
    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    const dialog = screen.getByRole('dialog', { name: 'Add deal' })
    expect(dialog).toHaveAccessibleDescription('It starts in New.')
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'Add deal' })).toHaveFocus()
  })

  it('closes with Escape, and has no description when it is given none', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AddDeal />)
    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    expect(screen.getByRole('dialog', { name: 'Add deal' })).not.toHaveAttribute('aria-describedby')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it("gives the focus back to the page's main part without scrolling to it, as Safari needs after a tap (A11Y-5)", async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <main id="main" tabIndex={-1}>
        <AddDeal />
      </main>,
    )
    const main = screen.getByRole('main')
    // Safari leaves the focus to the page's main part when a button in it is tapped.
    const button = screen.getByRole('button', { name: 'Add deal' })
    button.addEventListener('click', () => main.focus(), { capture: true })
    await user.click(button)
    const focus = vi.spyOn(main, 'focus')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(main).toHaveFocus()
    expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true })
  })
})
