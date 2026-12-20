import { useEffect, useState } from 'react'
import { getInstallEvent, onInstallChange, promptInstall, wasInstalled } from '../services/installPrompt'

// Kept for this visit only, so the pop-up comes back the next time the app is opened
const DISMISSED_KEY = 'cgps.installDismissed'
// Older versions hid the pop-up for a week; forget that so it shows again
const OLD_DISMISSED_KEY = 'cgps.installDismissedAt'
const SHOW_AFTER_MS = 4_000

/**
 * How the app can be installed here:
 * - 'button': the browser can install it at the press of a button (Android, desktop Chrome and Edge).
 * - 'ios': steps for Safari's Share menu.
 * - 'manual': steps for the browser menu, when the browser has not offered its install button
 *   (for example after someone said no to it once).
 * - 'installed': installed during this visit.
 * - null: already running as the app, or a browser that cannot install apps.
 */
export type InstallMode = 'button' | 'ios' | 'manual' | 'installed'

/** Already opened as an installed app. */
function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

/** iPhone or iPad Safari. iPads say they are Macs, so touch support tells them apart. */
function isIosSafari(): boolean {
  const ua = navigator.userAgent
  const ios = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
  // Other iOS browsers can also add to the home screen now, but their menus differ; Safari's steps are the known ones
  const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)
  return ios && safari
}

/** Browsers whose menu has an install option: any Android browser, and Chrome or Edge on a computer. */
function canInstallFromMenu(): boolean {
  const ua = navigator.userAgent
  return /Android/.test(ua) || /Chrome\/|Edg\//.test(ua)
}

/** Whether and how this browser can install the app. Updates when the browser offers or finishes an install. */
export function useInstallOptions(): { mode: InstallMode | null; install(): Promise<boolean> } {
  const [, setVersion] = useState(0)

  useEffect(() => onInstallChange(() => setVersion((v) => v + 1)), [])

  let mode: InstallMode | null = null
  if (wasInstalled()) mode = 'installed'
  else if (isStandalone()) mode = null
  else if (getInstallEvent()) mode = 'button'
  else if (isIosSafari()) mode = 'ios'
  else if (canInstallFromMenu()) mode = 'manual'

  return { mode, install: promptInstall }
}

function dismissedThisVisit(): boolean {
  try {
    localStorage.removeItem(OLD_DISMISSED_KEY)
    return sessionStorage.getItem(DISMISSED_KEY) === '1'
  } catch {
    return false
  }
}

export interface InstallPrompt {
  mode: Exclude<InstallMode, 'installed'> | null // null: don't show the pop-up
  install(): void
  dismiss(): void
}

/**
 * The install pop-up. It waits a few seconds so it never greets people first, and closing it hides it
 * until the app is opened again.
 */
export function useInstallPrompt(): InstallPrompt {
  const { mode, install } = useInstallOptions()
  const [ready, setReady] = useState(false)
  const [dismissed, setDismissed] = useState(dismissedThisVisit)

  useEffect(() => {
    const timer = setTimeout(() => setReady(true), SHOW_AFTER_MS)
    return () => clearTimeout(timer)
  }, [])

  function dismiss() {
    setDismissed(true)
    try {
      sessionStorage.setItem(DISMISSED_KEY, '1')
    } catch {
      // storage blocked: it stays hidden until the page is reloaded
    }
  }

  return {
    mode: ready && !dismissed && mode !== 'installed' ? mode : null,
    install: () => {
      void install().then((accepted) => {
        if (!accepted) dismiss()
      })
    },
    dismiss,
  }
}
