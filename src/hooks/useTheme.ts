import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

/** index.html reads the same key before the page is drawn. */
const STORAGE_KEY = 'cgps.theme'
const listeners = new Set<() => void>()

function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

function apply(theme: Theme): void {
  document.documentElement.dataset.theme = theme
  listeners.forEach((listener) => listener())
}

// Follow a change made in another tab
window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY) apply(event.newValue === 'dark' ? 'dark' : 'light')
})

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function toggle(): void {
  const next = getTheme() === 'dark' ? 'light' : 'dark'
  apply(next)
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // storage blocked: the choice lasts until the page is reloaded
  }
}

export function useTheme(): { theme: Theme; toggle: () => void } {
  return { theme: useSyncExternalStore(subscribe, getTheme), toggle }
}
