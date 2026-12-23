import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { formatFullMoment } from '../lib/dates'
import { renderWithProviders } from '../test/render'
import { FullDateTip } from './FullDateTip'

const VALUE = '2026-12-15T10:05:00Z'
const FULL = formatFullMoment(VALUE)

function renderTip() {
  renderWithProviders(
    <>
      <FullDateTip value={VALUE}>2 hours ago</FullDateTip>
      <p>Elsewhere</p>
    </>,
  )
  return screen.getByRole('button', { name: '2 hours ago' })
}

async function expectOpen() {
  expect(await screen.findByRole('tooltip')).toHaveTextContent(FULL)
}

async function expectClosed() {
  await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument())
}

describe('FullDateTip (A11Y-7)', () => {
  it('always gives a screen reader the full date, without showing it', () => {
    expect(renderTip()).toHaveAccessibleDescription(FULL)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('opens on a tap, stays open on another, and closes on a tap elsewhere', async () => {
    const user = userEvent.setup()
    const button = renderTip()
    await user.pointer({ keys: '[TouchA]', target: button })
    await expectOpen()
    await user.pointer({ keys: '[TouchA]', target: button })
    await expectOpen()
    await user.pointer({ keys: '[TouchA]', target: screen.getByText('Elsewhere') })
    await expectClosed()
  })

  it('opens when the mouse rests on it, and a click leaves it open', async () => {
    const user = userEvent.setup()
    const button = renderTip()
    await user.hover(button)
    await expectOpen()
    await user.click(button)
    await expectOpen()
  })

  it('opens when the keyboard reaches it, closes with Escape and opens again with Enter', async () => {
    const user = userEvent.setup()
    const button = renderTip()
    await user.tab()
    expect(button).toHaveFocus()
    await expectOpen()
    await user.keyboard('{Escape}')
    await expectClosed()
    await user.keyboard('{Enter}')
    await expectOpen()
    await user.tab()
    await expectClosed()
  })
})
