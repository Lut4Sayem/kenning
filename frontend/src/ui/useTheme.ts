import { useSyncExternalStore } from 'react'

// App theme: the user's choice in localStorage "kf.theme"; "system" follows prefers-color-scheme.
// index.html applies it before first paint with the same rules; this keeps <html data-theme> in step afterwards.
export type ThemeChoice = 'light' | 'dark' | 'system'
export type Theme = 'light' | 'dark'

const KEY = 'kf.theme'
const DARK = '(prefers-color-scheme: dark)'
const THEME_COLOR: Record<Theme, string> = { light: '#eff5f3', dark: '#171d1c' } // = --ground per theme

function readChoice(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

export function resolveTheme(choice: ThemeChoice): Theme {
  if (choice !== 'system') return choice
  return window.matchMedia?.(DARK).matches ? 'dark' : 'light'
}

const listeners = new Set<() => void>()
let choice = readChoice()
let snapshot = { choice, theme: resolveTheme(choice) }

function apply() {
  snapshot = { choice, theme: resolveTheme(choice) }
  document.documentElement.dataset.theme = snapshot.theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[snapshot.theme])
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  const m = window.matchMedia?.(DARK)
  const onSystem = () => { if (choice === 'system') apply() }
  m?.addEventListener('change', onSystem)
  return () => {
    listeners.delete(l)
    m?.removeEventListener('change', onSystem)
  }
}

export function setThemeChoice(next: ThemeChoice) {
  choice = next
  try {
    if (next === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, next)
  } catch {
    // storage blocked: the choice lasts for this tab only
  }
  apply()
}

/** The user's theme choice, the theme it resolves to, and a setter. */
export function useTheme() {
  const s = useSyncExternalStore(subscribe, () => snapshot)
  return { choice: s.choice, theme: s.theme, setChoice: setThemeChoice }
}
