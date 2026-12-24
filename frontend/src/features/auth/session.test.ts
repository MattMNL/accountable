// @vitest-environment node
import { AuthApiError, AuthRetryableFetchError, type AuthError } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { problemText } from '../../lib/problems'
import { nameFor, signInProblem } from './session'

describe("a person's name (detail 26)", () => {
  it.each([
    [{ display_name: 'Dana Ortiz', full_name: 'Dana M. Ortiz' }, 'Dana Ortiz'],
    [{ full_name: 'Dana M. Ortiz', name: 'dana' }, 'Dana M. Ortiz'],
    [{ name: '  Dana  ' }, 'Dana'],
    [{ display_name: '   ' }, 'dana.ortiz'],
    [{ display_name: 42 }, 'dana.ortiz'],
    [{}, 'dana.ortiz'],
  ])('from %o is %s', (metadata, name) => {
    expect(nameFor({ email: 'dana.ortiz@northwind.example', user_metadata: metadata })).toBe(name)
  })

  it('is "Someone" without a name or an email', () => {
    expect(nameFor({ email: undefined, user_metadata: {} })).toBe('Someone')
  })
})

describe('what a failed sign-in says', () => {
  const says = (error: AuthError) => problemText(signInProblem(error))

  it('names a wrong email or password, an unconfirmed email and a lost connection', () => {
    expect(says(new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'))).toBe(
      "That email and password don't match. Check them and try again.",
    )
    expect(says(new AuthApiError('Email not confirmed', 400, 'email_not_confirmed'))).toBe(
      'This email address isn’t confirmed yet. Ask whoever added you to confirm it in Supabase.',
    )
    expect(says(new AuthRetryableFetchError('Failed to fetch', 0))).toBe(
      "Accountable can't reach the sign-in service. Check your internet connection and try again.",
    )
    expect(says(new AuthApiError('Request rate limit reached', 429, 'over_request_rate_limit'))).toBe(
      "Accountable couldn't sign you in. Try again.",
    )
  })
})
