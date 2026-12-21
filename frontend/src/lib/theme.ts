// Light or dark mode, kept in this browser (GEN-6, Decision 26). The script in index.html applies
// the saved choice before the page is drawn; this module reads it, changes it and tells the
// components that use it.

import { useSyncExternalStore } from 'react'

/** Light, the default, or dark. */
export type Theme = 'light' | 'dark'

/** The mode, and whether the browser lets Accountable remember it. */
export type ThemeState = { theme: Theme; canRemember: boolean }

/** Where the choice is kept. index.html reads the same key. */
export const THEME_KEY = 'accountable-theme'

// One object for each state, so React sees the same snapshot until the mode changes.
const STATES: Record<Theme, Record<'remembered' | 'forgotten', ThemeState>> = {
  light: { remembered: { theme: 'light', canRemember: true }, forgotten: { theme: 'light', canRemember: false } },
  dark: { remembered: { theme: 'dark', canRemember: true }, forgotten: { theme: 'dark', canRemember: false } },
}

let current: ThemeState | undefined
const listeners = new Set<() => void>()

/** The saved choice. A missing or unknown value means light. A browser that blocks site data
 * throws on any use of localStorage: then the page starts light, and the switch says why (NAV-4,
 * Decision 26). */
function readSaved(): ThemeState {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? STATES.dark.remembered : STATES.light.remembered
  } catch {
    return STATES.light.forgotten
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

/** The mode and whether it can be remembered, kept up to date as it changes. */
export function useTheme(): ThemeState {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}

/** Changes the mode for the whole page, including what Radix draws outside the app, such as
 * dialogs and toasts, and saves it. If the browser blocks site data, the mode still changes for
 * this visit, and useTheme says it can't be remembered. */
export function setTheme(theme: Theme): void {
  const root = document.documentElement
  if (theme === 'dark') {
    root.dataset.theme = 'dark'
    root.style.colorScheme = 'dark'
  } else {
    delete root.dataset.theme
    root.style.removeProperty('color-scheme')
  }
  let canRemember = true
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    canRemember = false
  }
  current = STATES[theme][canRemember ? 'remembered' : 'forgotten']
  for (const listener of listeners) listener()
}
