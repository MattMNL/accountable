import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MESSAGES, TEST_USER } from './session'
import { SignInPage } from './SignInPage'

function signedOut(mode: 'local' | 'supabase' = 'supabase', signIn = vi.fn(() => Promise.resolve<string | null>(null))) {
  render(<SignInPage session={{ status: 'signed-out', mode, signIn }} />)
  return signIn
}

describe('the sign-in screen (AUTH-2)', () => {
  it('has a labelled, required email and password, and a title', () => {
    signedOut()
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
    const email = screen.getByLabelText(/^Email/)
    expect(email).toHaveAttribute('type', 'email')
    expect(email).toHaveAttribute('autocomplete', 'username')
    expect(email).toHaveAttribute('aria-required', 'true')
    const password = screen.getByLabelText(/^Password/)
    expect(password).toHaveAttribute('type', 'password')
    expect(password).toHaveAttribute('autocomplete', 'current-password')
    expect(password).toHaveAttribute('aria-required', 'true')
    expect(document.title).toBe('Sign in · Accountable')
  })

  it('asks for what is missing, and moves the focus to it', async () => {
    const signIn = signedOut()
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Enter your email.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Email/)).toHaveFocus()
    expect(screen.getByLabelText(/^Email/)).toHaveAttribute('aria-invalid', 'true')
    expect(signIn).not.toHaveBeenCalled()
  })

  it('signs in with what was typed, and shows a failure where the focus goes', async () => {
    const signIn = signedOut(
      'supabase',
      vi.fn(() => Promise.resolve<string | null>(MESSAGES.unreachable)),
    )
    await userEvent.type(screen.getByLabelText(/^Email/), ' dana@northwind.example ')
    await userEvent.type(screen.getByLabelText(/^Password/), 'secret words{Enter}')
    expect(signIn).toHaveBeenCalledWith('dana@northwind.example', 'secret words')
    const problem = await screen.findByRole('alert')
    expect(problem).toHaveTextContent(MESSAGES.unreachable)
    expect(problem).toHaveFocus()
  })

  it('names the test user in local mode only', () => {
    signedOut('local')
    expect(screen.getByText(/Local mode, on this computer only/)).toHaveTextContent(
      `Sign in as ${TEST_USER.email} with the password ${TEST_USER.password}.`,
    )
  })
})
