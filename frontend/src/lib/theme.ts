// The theme, light, dark or system, kept in this browser (GEN-6, Decision 26). The script in
// index.html applies the saved choice before the page is drawn; this module reads it, changes it,
// follows the device while System is chosen, and tells the components that use it.

import { useSyncExternalStore } from 'react'

/** What the person chose. System, the default, follows the device's setting. */
export type ThemeChoice = 'light' | 'dark' | 'system'

/** What the page shows. */
export type Theme = 'light' | 'dark'

/** The choice, what it shows now, and whether the browser lets Accountable remember it. */
export type ThemeState = { choice: ThemeChoice; theme: Theme; canRemember: boolean }

/** Where the choice is kept. index.html reads the same key. */
export const THEME_KEY = 'accountable-theme'

/** The device's own setting, as index.html reads it. */
const DEVICE_QUERY = '(prefers-color-scheme: dark)'

const CHOICES: readonly ThemeChoice[] = ['light', 'dark', 'system']

let current: ThemeState | undefined
const listeners = new Set<() => void>()

function deviceTheme(): Theme {
  return typeof window.matchMedia === 'function' && window.matchMedia(DEVICE_QUERY).matches ? 'dark' : 'light'
}

function resolve(choice: ThemeChoice): Theme {
  return choice === 'system' ? deviceTheme() : choice
}

function isChoice(value: string | null): value is ThemeChoice {
  return CHOICES.includes(value as ThemeChoice)
}

/** The saved choice. A missing or unknown value means System. A browser that blocks site data
 * throws on any use of localStorage: then the page follows the device, and the menu says the
 * choice can't be kept (NAV-4, Decision 26). */
function readSaved(): ThemeState {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    const choice = isChoice(saved) ? saved : 'system'
    return { choice, theme: resolve(choice), canRemember: true }
  } catch {
    return { choice: 'system', theme: deviceTheme(), canRemember: false }
  }
}

function snapshot(): ThemeState {
  current ??= readSaved()
  return current
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Shows a theme on the whole page, including what Radix draws outside the app, such as dialogs
 * and toasts. color-scheme makes the browser's own controls match. */
function show(theme: Theme) {
  const root = document.documentElement
  if (theme === 'dark') {
    root.dataset.theme = 'dark'
    root.style.colorScheme = 'dark'
  } else {
    delete root.dataset.theme
    root.style.removeProperty('color-scheme')
  }
}

function change(state: ThemeState) {
  current = state
  show(state.theme)
  for (const listener of listeners) listener()
}

/** The theme and whether it can be remembered, kept up to date as it changes. */
export function useTheme(): ThemeState {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}

/** Changes the theme and saves the choice. If the browser blocks site data, the theme still
 * changes for this visit, and useTheme says it can't be remembered. */
export function setTheme(choice: ThemeChoice): void {
  let canRemember = true
  try {
    localStorage.setItem(THEME_KEY, choice)
  } catch {
    canRemember = false
  }
  change({ choice, theme: resolve(choice), canRemember })
}

/** While System is chosen, the page follows the device as its setting changes. main.tsx calls it
 * once, so it works on every screen, the sign-in screen included. Returns how to stop. */
export function followTheDevice(): () => void {
  if (typeof window.matchMedia !== 'function') return () => {}
  const media = window.matchMedia(DEVICE_QUERY)
  const onChange = () => {
    const state = snapshot()
    if (state.choice === 'system') change({ ...state, theme: deviceTheme() })
  }
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}
