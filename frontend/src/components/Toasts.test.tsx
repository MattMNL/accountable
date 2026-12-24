import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import { Dialog } from './Dialog'
import { useToast } from './Toasts'

function Saver() {
  const toast = useToast()
  return (
    <>
      <button type="button" onClick={() => toast('Contact added')}>
        Save
      </button>
      <button type="button" onClick={() => toast("Couldn't save. Try again.", 'error')}>
        Fail
      </button>
      <button type="button" onClick={() => toast("Couldn't move the deal. Try again.", 'error')}>
        Fail to move
      </button>
    </>
  )
}

function messages(): HTMLElement {
  return screen.getByRole('region', { name: /^Notifications/ })
}

/** The text of each message on the page, oldest first. */
function shown(): (string | null)[] {
  return [...messages().querySelectorAll('[data-tone]')].map((toast) => toast.textContent)
}

describe('the toasts', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('show a message that screen readers hear, and Dismiss closes it', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Saver />)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(messages()).toHaveTextContent('Contact added')
    await user.click(screen.getByRole('button', { name: 'Dismiss' }))
    await waitFor(() => expect(messages()).not.toHaveTextContent('Contact added'))
  })

  it('mark a failure as an error', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Saver />)
    await user.click(screen.getByRole('button', { name: 'Fail' }))
    const text = screen.getAllByText("Couldn't save. Try again.").find((element) => element.closest('[data-tone]'))
    expect(text?.closest('[data-tone]')).toHaveAttribute('data-tone', 'error')
  })

  it('keep the three newest messages', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Saver />)
    for (let i = 0; i < 4; i++) await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(messages().querySelectorAll('[data-tone]')).toHaveLength(3)
  })

  it('keep an error when newer messages come, and let the saved ones make room', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Saver />)
    await user.click(screen.getByRole('button', { name: 'Fail' }))
    for (let i = 0; i < 4; i++) await user.click(screen.getByRole('button', { name: 'Save' }))
    await user.click(screen.getByRole('button', { name: 'Fail to move' }))
    expect(shown()).toEqual(["Couldn't save. Try again.", 'Contact added', "Couldn't move the deal. Try again."])
  })

  it('show the same error once, in the newest place', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Saver />)
    for (const name of ['Fail', 'Fail to move', 'Fail']) await user.click(screen.getByRole('button', { name }))
    expect(shown()).toEqual(["Couldn't move the deal. Try again.", "Couldn't save. Try again."])
  })

  it('let a saved message go by itself, and keep an error until it is closed', () => {
    vi.useFakeTimers()
    renderWithProviders(<Saver />)
    fireEvent.click(screen.getByRole('button', { name: 'Fail' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(shown()).toEqual(["Couldn't save. Try again.", 'Contact added'])
    act(() => vi.advanceTimersByTime(6_000))
    expect(shown()).toEqual(["Couldn't save. Try again."])
    act(() => vi.advanceTimersByTime(60 * 60_000))
    expect(shown()).toEqual(["Couldn't save. Try again."])
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    act(() => vi.advanceTimersByTime(1_000))
    expect(shown()).toEqual([])
  })

  it('close with Dismiss while a dialog is open over the page, and leave the dialog as it was', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const page = (isOpen: boolean) => (
      <>
        <Saver />
        <Dialog open={isOpen} onOpenChange={onOpenChange} title="Add deal">
          <input aria-label="Name" />
        </Dialog>
      </>
    )
    const { rerender } = renderWithProviders(page(false))
    await user.click(screen.getByRole('button', { name: 'Fail' }))
    rerender(page(true))
    await user.type(screen.getByLabelText('Name'), 'Harbour expansion')
    await user.click(screen.getByRole('button', { name: 'Dismiss', hidden: true }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Dismiss', hidden: true })).toBeNull())
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Name')).toHaveValue('Harbour expansion')
  })

  it('leave no timer running when the page goes just after a message is closed', () => {
    vi.useFakeTimers()
    const { unmount } = renderWithProviders(<Saver />)
    fireEvent.click(screen.getByRole('button', { name: 'Fail' }))
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('do nothing for a page drawn without them', () => {
    render(<Saver />)
    act(() => screen.getByRole('button', { name: 'Save' }).click())
    expect(screen.queryByText('Contact added')).toBeNull()
  })
})
