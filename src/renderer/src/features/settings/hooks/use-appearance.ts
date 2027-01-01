import { useState } from 'react'

const STORAGE_KEY = 'appearance'

export const COLOR_SCHEMES = {
  system: 'System',
  light: 'Light',
  dark: 'Dark'
}

// By the name main.css knows their colours by, in the order they are listed.
export const THEMES = {
  highlighter: 'Highlighter',
  mono: 'Mono',
  ice: 'Ice',
  violet: 'Violet',
  'loupe-chat': 'Loupe Chat',
  iris: 'Iris'
}

export type ColorScheme = keyof typeof COLOR_SCHEMES
export type Theme = keyof typeof THEMES

export interface Appearance {
  // System follows the setting of Windows, macOS or Linux.
  colorScheme: ColorScheme
  theme: Theme
}

function isKeyOf<T extends object>(choices: T, value: unknown): value is keyof T {
  return typeof value === 'string' && Object.hasOwn(choices, value)
}

// Skips anything saved by a version of the app with other choices.
function load(): Appearance {
  let saved: Partial<Record<keyof Appearance, unknown>> = {}
  try {
    saved = (JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') ?? {}) as typeof saved
  } catch {
    // Not readable, so start over.
  }
  return {
    colorScheme: isKeyOf(COLOR_SCHEMES, saved.colorScheme) ? saved.colorScheme : 'dark',
    theme: isKeyOf(THEMES, saved.theme) ? saved.theme : 'highlighter'
  }
}

const systemDark = window.matchMedia('(prefers-color-scheme: dark)')

function apply({ colorScheme, theme }: Appearance): void {
  const page = document.documentElement
  const isDark = colorScheme === 'system' ? systemDark.matches : colorScheme === 'dark'
  page.classList.toggle('dark', isDark)
  page.dataset.theme = theme
}

// Call once, before the first render. Until then, the page looks as set in index.html.
export function startAppearance(): void {
  apply(load())
  systemDark.addEventListener('change', () => apply(load()))
}

// How the app looks, remembered between launches.
export function useAppearance(): [Appearance, (change: Partial<Appearance>) => void] {
  const [appearance, setAppearance] = useState(load)

  function change(changes: Partial<Appearance>): void {
    const next = { ...appearance, ...changes }
    setAppearance(next)
    apply(next)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }

  return [appearance, change]
}
