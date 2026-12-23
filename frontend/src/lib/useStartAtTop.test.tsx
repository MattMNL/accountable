import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, useNavigate } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import { useStartAtTop } from './useStartAtTop'

function Page() {
  useStartAtTop()
  const navigate = useNavigate()
  return (
    <>
      <Link to="/deals">Deals</Link>
      <Link to="/contacts?q=grace" replace>
        Search
      </Link>
      <button type="button" onClick={() => void navigate(-1)}>
        Back
      </button>
    </>
  )
}

describe('useStartAtTop', () => {
  const scrollTo = vi.fn()

  beforeEach(() => {
    scrollTo.mockClear()
    vi.spyOn(window, 'scrollTo').mockImplementation(scrollTo)
  })

  it('goes to the top of a page that a link opens, and leaves Back to the browser', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Page />, { route: '/contacts' })
    expect(scrollTo).not.toHaveBeenCalled()
    await user.click(screen.getByRole('link', { name: 'Deals' }))
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith(0, 0)
    scrollTo.mockClear()
    await act(() => user.click(screen.getByRole('button', { name: 'Back' })))
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it("stays put when only a list's search, sort or filter changes", async () => {
    renderWithProviders(<Page />, { route: '/contacts' })
    await userEvent.setup().click(screen.getByRole('link', { name: 'Search' }))
    expect(scrollTo).not.toHaveBeenCalled()
  })
})
