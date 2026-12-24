import { act, render, screen } from '@testing-library/react'
import { memo } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { systemLanguage } from './language'

/** language.ts reads the saved choice once, as the page loads, so each test loads it afresh. */
async function loadLanguage() {
  vi.resetModules()
  return import('./language')
}

/** The browser's preferred languages, which a test can change as a person would in its settings. */
function preferLanguages(...languages: string[]) {
  vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(languages)
}

/** As a browser that blocks site data: every use of localStorage throws. */
function blockSiteData() {
  const refuse = () => {
    throw new DOMException('The operation is insecure.', 'SecurityError')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)
}

type Loaded = Awaited<ReturnType<typeof loadLanguage>>

function Shown({ language }: { language: Loaded }) {
  const text = language.useText()
  const { choice, language: shown, canRemember } = language.useLanguage()
  return <p>{`${choice}: ${shown}, ${text('language.title')}, ${canRemember ? 'remembered' : 'forgotten'}`}</p>
}

const root = document.documentElement

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  root.lang = ''
})

describe('the language System gives (detail 28)', () => {
  it.each([
    [['nl-BE'], 'nl'],
    [['es-MX', 'en-US'], 'es'],
    [['de-DE', 'nl', 'en'], 'nl'],
    [['en-GB', 'nl'], 'en'],
    [['NL'], 'nl'],
    [['fr', 'de', 'ja'], 'en'],
    [['nds', 'est'], 'en'],
    [[], 'en'],
  ])('a browser that prefers %j gets %s', (preferred, expected) => {
    expect(systemLanguage(preferred)).toBe(expected)
  })
})

describe('the language', () => {
  it("follows the browser's languages when nothing is saved", async () => {
    preferLanguages('nl-NL', 'en')
    const language = await loadLanguage()
    render(<Shown language={language} />)
    expect(screen.getByText('system: nl, Taal, remembered')).toBeInTheDocument()
  })

  it('follows the browser when the saved value is none of the four', async () => {
    preferLanguages('es')
    localStorage.setItem('accountable-language', 'klingon')
    const language = await loadLanguage()
    render(<Shown language={language} />)
    expect(screen.getByText('system: es, Idioma, remembered')).toBeInTheDocument()
  })

  it.each([
    ['en', 'en: en, Language, remembered'],
    ['nl', 'nl: nl, Taal, remembered'],
    ['es', 'es: es, Idioma, remembered'],
    ['system', 'system: nl, Taal, remembered'],
  ])('starts with %s when it was saved, whatever the browser prefers', async (saved, expected) => {
    preferLanguages('nl')
    localStorage.setItem('accountable-language', saved)
    const language = await loadLanguage()
    render(<Shown language={language} />)
    expect(screen.getByText(expected)).toBeInTheDocument()
  })

  it("saves each choice, says it in the page's lang and changes what's drawn at once", async () => {
    preferLanguages('nl')
    const language = await loadLanguage()
    const stop = language.followTheBrowser()
    expect(root.lang).toBe('nl')
    render(<Shown language={language} />)

    act(() => language.setLanguage('es'))
    expect(localStorage.getItem('accountable-language')).toBe('es')
    expect(root.lang).toBe('es')
    expect(screen.getByText('es: es, Idioma, remembered')).toBeInTheDocument()
    expect(language.t('language.title')).toBe('Idioma')

    act(() => language.setLanguage('system'))
    expect(localStorage.getItem('accountable-language')).toBe('system')
    expect(root.lang).toBe('nl')
    expect(screen.getByText('system: nl, Taal, remembered')).toBeInTheDocument()
    stop()
  })

  it('follows the browser as its languages change while System is chosen, and not otherwise', async () => {
    preferLanguages('en')
    const language = await loadLanguage()
    const stop = language.followTheBrowser()
    render(<Shown language={language} />)

    preferLanguages('es-AR')
    act(() => void window.dispatchEvent(new Event('languagechange')))
    expect(screen.getByText('system: es, Idioma, remembered')).toBeInTheDocument()
    expect(root.lang).toBe('es')

    act(() => language.setLanguage('en'))
    preferLanguages('nl')
    act(() => void window.dispatchEvent(new Event('languagechange')))
    expect(screen.getByText('en: en, Language, remembered')).toBeInTheDocument()

    act(() => language.setLanguage('system'))
    stop()
    preferLanguages('es')
    act(() => void window.dispatchEvent(new Event('languagechange')))
    expect(screen.getByText('system: nl, Taal, remembered')).toBeInTheDocument()
  })

  it("follows the browser when it blocks site data, still changes the language, and says it can't be remembered", async () => {
    preferLanguages('nl')
    blockSiteData()
    const language = await loadLanguage()
    render(<Shown language={language} />)
    expect(screen.getByText('system: nl, Taal, forgotten')).toBeInTheDocument()
    act(() => language.setLanguage('es'))
    expect(screen.getByText('es: es, Idioma, forgotten')).toBeInTheDocument()
  })

  it('draws a component that otherwise skips drawing, and only when the language changes', async () => {
    const language = await loadLanguage()
    const drawn = vi.fn()
    const Card = memo(function Card() {
      drawn()
      return <p>{language.useText()('language.title')}</p>
    })
    render(<Card />)
    act(() => language.setLanguage('en'))
    expect(drawn).toHaveBeenCalledTimes(1)
    act(() => language.setLanguage('nl'))
    expect(screen.getByText('Taal')).toBeInTheDocument()
    expect(drawn).toHaveBeenCalledTimes(2)
  })

  it('makes a costly thing once for each language', async () => {
    const language = await loadLanguage()
    const make = vi.fn((locale: string) => ({ locale }))
    const formatter = language.perLanguage(make)
    expect(formatter()).toBe(formatter())
    expect(formatter().locale).toBe('en-US')
    language.setLanguage('nl')
    expect(formatter().locale).toBe('nl-NL')
    language.setLanguage('en')
    expect(formatter().locale).toBe('en-US')
    expect(make.mock.calls).toEqual([['en-US'], ['nl-NL']])
  })
})
