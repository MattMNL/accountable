import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { chooseLanguage } from '../test/language'
import { LanguagePicker } from './LanguagePicker'

describe('LanguagePicker', () => {
  it('offers System and each language in its own words, marked with its language, with System chosen at first', () => {
    render(<LanguagePicker />)
    const options = within(screen.getByRole('combobox', { name: 'Language' })).getAllByRole('option')
    expect(options.map((option) => [option.textContent, option.getAttribute('lang')])).toEqual([
      ['System', null],
      ['English', 'en'],
      ['Nederlands', 'nl'],
      ['Español', 'es'],
    ])
    expect(options[0]).toHaveProperty('selected', true)
  })

  it('changes the language, saves it, and keeps the focus', async () => {
    const user = userEvent.setup()
    render(<LanguagePicker />)
    await user.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'Nederlands')
    const picker = screen.getByRole('combobox', { name: 'Taal' })
    expect(picker).toHaveDisplayValue('Nederlands')
    expect(picker).toHaveFocus()
    expect(within(picker).getByRole('option', { name: 'Systeem' })).toBeInTheDocument()
    expect(localStorage.getItem('accountable-language')).toBe('nl')
  })

  it("shows a language that's chosen elsewhere", () => {
    render(<LanguagePicker />)
    chooseLanguage('es')
    expect(screen.getByRole('combobox', { name: 'Idioma' })).toHaveDisplayValue('Español')
  })
})
