import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import { deleteOrganizationQuestion } from '../crm/lib/deletes'
import { renderWithProviders } from '../test/render'
import { Button } from './Button'
import { ConfirmDelete, type DeleteQuestion } from './ConfirmDelete'

const QUESTION = deleteOrganizationQuestion('Northwind Traders', { deals: 3, activities: 14, contacts: 5 })

function Harness({ question = QUESTION, onConfirm }: { question?: DeleteQuestion; onConfirm: () => Promise<unknown> }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Delete</Button>
      <ConfirmDelete open={open} onOpenChange={setOpen} question={question} onConfirm={onConfirm} />
    </>
  )
}

async function openDialog(onConfirm: () => Promise<unknown> = async () => {}, question?: DeleteQuestion) {
  const user = userEvent.setup()
  renderWithProviders(<Harness onConfirm={onConfirm} question={question} />)
  await user.click(screen.getByRole('button', { name: 'Delete' }))
  return user
}

describe('ConfirmDelete', () => {
  it('puts the focus on Cancel first', async () => {
    await openDialog()
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  })

  it('names the record and says what happens to its linked records', async () => {
    await openDialog()
    const dialog = screen.getByRole('alertdialog', { name: 'Delete Northwind Traders?' })
    expect(dialog).toHaveTextContent('This also deletes its 3 deals and their 14 activities.')
    expect(dialog).toHaveTextContent('Its 5 contacts stay, without an organization.')
    expect(dialog).toHaveTextContent("You can't undo this.")
    expect(screen.getByRole('button', { name: 'Delete organization' })).toBeEnabled()
  })

  it('closes with Escape and gives the focus back', async () => {
    const user = await openDialog()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveFocus()
  })

  it('deletes and closes', async () => {
    const onConfirm = vi.fn(async () => {})
    const user = await openDialog(onConfirm)
    await user.click(screen.getByRole('button', { name: 'Delete organization' }))
    expect(onConfirm).toHaveBeenCalledOnce()
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('stays open and says why when the delete fails', async () => {
    const onConfirm = vi.fn(async () => {
      throw new ApiError(404, 'Organization not found.')
    })
    const user = await openDialog(onConfirm)
    await user.click(screen.getByRole('button', { name: 'Delete organization' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't delete it. Organization not found.")
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })

  it("can't delete until the counts have loaded", async () => {
    await openDialog(async () => {}, { ...QUESTION, body: null })
    expect(screen.getByRole('alertdialog', { name: 'Delete Northwind Traders?' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete organization' })).toBeDisabled()
  })
})
