import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { problem } from '../../lib/problems'
import { chooseLanguage } from '../../test/language'
import { TEST_USER } from './session'
import { SignInPage, SignInUnavailable } from './SignInPage'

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
      vi.fn(() => Promise.resolve<string | null>(problem('sign_in_unreachable'))),
    )
    await userEvent.type(screen.getByLabelText(/^Email/), ' dana@northwind.example ')
    await userEvent.type(screen.getByLabelText(/^Password/), 'secret words{Enter}')
    expect(signIn).toHaveBeenCalledWith('dana@northwind.example', 'secret words')
    const message = await screen.findByRole('alert')
    expect(message).toHaveTextContent("Accountable can't reach the sign-in service. Check your internet connection and try again.")
    expect(message).toHaveFocus()
  })

  it('names the test user in local mode only', () => {
    signedOut('local')
    expect(screen.getByText(/Local mode, on this computer only/)).toHaveTextContent(
      `Sign in as ${TEST_USER.email} with the password ${TEST_USER.password}.`,
    )
  })

  it('changes language in place, with what was typed and the errors under the fields (LANG-2)', async () => {
    const user = userEvent.setup()
    signedOut('local')
    await user.type(screen.getByLabelText(/^Email/), 'dana@northwind.example')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Enter your password.')).toBeInTheDocument()

    await user.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'Español')
    expect(screen.getByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(screen.getByLabelText(/^Correo/)).toHaveValue('dana@northwind.example')
    expect(screen.getByLabelText(/^Contraseña/)).toHaveAccessibleDescription('Escribe tu contraseña.')
    expect(screen.getByText(/^Modo local/)).toHaveTextContent(
      `Inicia sesión como ${TEST_USER.email} con la contraseña ${TEST_USER.password}.`,
    )
    expect(document.title).toBe('Iniciar sesión · Accountable')
  })

  it("puts a sign-in that failed into the new language when it's chosen", async () => {
    signedOut(
      'supabase',
      vi.fn(() => Promise.resolve<string | null>(problem('wrong_password'))),
    )
    await userEvent.type(screen.getByLabelText(/^Email/), 'dana@northwind.example')
    await userEvent.type(screen.getByLabelText(/^Password/), 'wrong{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent(/^That email and password don't match/)
    chooseLanguage('nl')
    expect(screen.getByRole('alert')).toHaveTextContent(/^Dit e-mailadres en wachtwoord horen niet bij elkaar/)
  })

  it("has the language too when Accountable isn't answering", () => {
    render(<SignInUnavailable retry={() => {}} />)
    expect(screen.getByRole('heading', { name: "Accountable isn't answering" })).toBeInTheDocument()
    chooseLanguage('nl')
    expect(screen.getByRole('heading', { name: 'Accountable reageert niet' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Taal' })).toHaveDisplayValue('Nederlands')
  })
})
