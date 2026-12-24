import { describe, expect, it } from 'vitest'
import { chooseLanguage } from '../test/language'
import { problem, problemText, serverProblem } from './problems'

describe('a problem', () => {
  it('is put into words in the language of the moment', () => {
    const wrong = problem('wrong_password')
    expect(problemText(wrong)).toBe("That email and password don't match. Check them and try again.")
    chooseLanguage('nl')
    expect(problemText(wrong)).toBe('Dit e-mailadres en wachtwoord horen niet bij elkaar. Controleer ze en probeer het opnieuw.')
  })

  it("is the server's own English words when this page doesn't know the code, in every language (Decision 43)", () => {
    chooseLanguage('es')
    expect(problemText(serverProblem('Choose a colour.', { code: 'choose_colour' }))).toBe('Choose a colour.')
    expect(problemText(serverProblem('Choose a colour.', undefined))).toBe('Choose a colour.')
  })
})
