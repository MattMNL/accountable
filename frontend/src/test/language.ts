import { act } from '@testing-library/react'
import { afterEach } from 'vitest'
import { LANGUAGE_KEY, setLanguage, type LanguageChoice } from '../lib/language'

/** Changes the language as the picker does, while a page is open. Each test starts in English again. */
export function chooseLanguage(choice: LanguageChoice) {
  act(() => setLanguage(choice))
}

afterEach(() => {
  // jsdom's browser prefers US English.
  chooseLanguage('system')
  localStorage.removeItem(LANGUAGE_KEY)
})
