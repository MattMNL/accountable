import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../test/render'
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
    </>
  )
}

function messages(): HTMLElement {
  return screen.getByRole('region', { name: /^Notifications/ })
}

describe('the toasts', () => {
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

  it('do nothing for a page drawn without them', () => {
    render(<Saver />)
    act(() => screen.getByRole('button', { name: 'Save' }).click())
    expect(screen.queryByText('Contact added')).toBeNull()
  })
})
