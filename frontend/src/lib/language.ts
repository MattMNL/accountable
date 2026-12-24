// The language, kept in this browser like the theme (LANG-2, Decision 41). This module reads the saved choice,
// changes it, follows the browser while System is chosen, and tells the components that show text. It also holds
// i18next, which finds each text by its key in the catalogues (Decision 42).

import { createInstance, type TFunction } from 'i18next'
import { useSyncExternalStore } from 'react'
import { initReactI18next } from 'react-i18next'
import { en } from '../locales/en'
import { es } from '../locales/es'
import { nl } from '../locales/nl'

declare module 'i18next' {
  // The keys, and the names and numbers each text needs, are checked against the English catalogue.
  interface CustomTypeOptions {
    resources: { translation: typeof en }
  }
}

/** The languages Accountable has. Adding one takes its catalogue and an entry here (LANG-5). `locale` is
 * how the browser writes its dates, numbers and money: English is always the US's (LANG-3). */
export const LANGUAGES = [
  { id: 'en', locale: 'en-US', texts: en },
  { id: 'nl', locale: 'nl-NL', texts: nl },
  { id: 'es', locale: 'es-ES', texts: es },
] as const

/** A language Accountable has. */
export type Language = (typeof LANGUAGES)[number]['id']

/** What the person chose. System, the default, follows the browser's preferred languages. */
export type LanguageChoice = 'system' | Language

/** Finds a text by its key, such as `t('language.title')`. */
export type Translate = TFunction

/** The choice, what it shows now, and whether the browser lets Accountable remember it. */
export type LanguageState = { choice: LanguageChoice; language: Language; canRemember: boolean }

/** Where the choice is kept. */
export const LANGUAGE_KEY = 'accountable-language'

const DEFAULT: Language = 'en'

/** Detail 28: the first of the browser's preferred languages that Accountable has, whatever its region, or
 * English. */
export function systemLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const found = LANGUAGES.find(({ id }) => id === tag.toLowerCase().split('-')[0])
    if (found) return found.id
  }
  return DEFAULT
}

function isChoice(value: string | null): value is LanguageChoice {
  return value === 'system' || LANGUAGES.some(({ id }) => id === value)
}

function resolve(choice: LanguageChoice): Language {
  return choice === 'system' ? systemLanguage(window.navigator.languages) : choice
}

/** The saved choice. A missing or unknown value means System. A browser that blocks site data
 * throws on any use of localStorage: then the page follows the browser's languages, and the menu says the choice
 * can't be kept (NAV-4). */
function readSaved(): LanguageState {
  // Tests of plain logic run without a page.
  if (typeof window === 'undefined') return { choice: 'system', language: DEFAULT, canRemember: false }
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY)
    const choice = isChoice(saved) ? saved : 'system'
    return { choice, language: resolve(choice), canRemember: true }
  } catch {
    return { choice: 'system', language: resolve('system'), canRemember: false }
  }
}

let current = readSaved()
const listeners = new Set<() => void>()

const i18n = createInstance()
// The catalogues are built in, so this is ready at once, before anything is drawn.
void i18n.use(initReactI18next).init({
  lng: current.language,
  fallbackLng: DEFAULT,
  resources: Object.fromEntries(LANGUAGES.map(({ id, texts }) => [id, { translation: texts }])),
  initAsync: false,
  // React escapes what it draws. Escaped twice, "Harbor & Finch" would show as "Harbor &amp; Finch".
  interpolation: { escapeValue: false },
})

/** Finds a text in the language as it is now, for what isn't drawn by React: a message in the corner, or what
 * a screen reader hears during a drag. Components use useText, which draws them again when it changes. */
export const t: Translate = i18n.t

// Kept until the language changes, so that a component that uses it draws again then and not before.
let currentText: Translate = i18n.getFixedT(current.language)

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function change(state: LanguageState) {
  current = state
  if (i18n.language !== state.language) {
    void i18n.changeLanguage(state.language)
    currentText = i18n.getFixedT(state.language)
  }
  document.documentElement.lang = state.language
  for (const listener of listeners) listener()
}

const snapshot = () => current
const textSnapshot = () => currentText

/** The language and whether it can be remembered, kept up to date as it changes. */
export function useLanguage(): LanguageState {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}

/** Finds texts in the chosen language, and draws the component again when that changes. Every component that shows
 * text, or a date, a number or an amount, uses it, because one that skips drawing would keep the old language. It's
 * lighter than react-i18next's own hook, which matters to a board of hundreds of cards (PERF-1). */
export function useText(): Translate {
  return useSyncExternalStore(subscribe, textSnapshot, textSnapshot)
}

/** Changes the language and saves the choice. If the browser blocks site data, it still changes for
 * this visit, and useLanguage says it can't be remembered. */
export function setLanguage(choice: LanguageChoice): void {
  let canRemember = true
  try {
    localStorage.setItem(LANGUAGE_KEY, choice)
  } catch {
    canRemember = false
  }
  change({ choice, language: resolve(choice), canRemember })
}

/** Says on the page which language it's in, and while System is chosen follows the browser's languages as they
 * change. main.tsx calls it once, before the first draw. Returns how to stop. */
export function followTheBrowser(): () => void {
  document.documentElement.lang = current.language
  const onChange = () => {
    if (current.choice === 'system') change({ ...current, language: resolve('system') })
  }
  window.addEventListener('languagechange', onChange)
  return () => window.removeEventListener('languagechange', onChange)
}

/** A choice of the picker, with its name in its own language, and the language that name is in: none for System. */
export type LanguageOption = { id: LanguageChoice; label: string; lang?: Language }

/** What the picker offers, in the user menu and on the sign-in screen (LANG-2). */
export function languageChoices(text: Translate): LanguageOption[] {
  return [
    { id: 'system', label: text('language.system') },
    ...LANGUAGES.map(({ id, texts }) => ({ id, label: texts.languageName, lang: id })),
  ]
}

/** Something that differs by language and is costly to make, such as a formatter: made once for each, and kept. */
export function perLanguage<T>(make: (locale: string) => T): () => T {
  const made = new Map<Language, T>()
  return () => {
    const { language } = current
    let value = made.get(language)
    if (value === undefined) {
      value = make(LANGUAGES.find(({ id }) => id === language)?.locale ?? language)
      made.set(language, value)
    }
    return value
  }
}
