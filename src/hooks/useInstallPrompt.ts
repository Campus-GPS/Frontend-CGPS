import { useEffect, useState } from 'react'
import { getInstallEvent, onInstallChange, promptInstall, wasInstalled } from '../services/installPrompt'

const DISMISSED_KEY = 'cgps.installDismissedAt'
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000
const SHOW_AFTER_MS = 4_000

/** 'button': the browser can install it (Android, desktop Chrome). 'ios': steps for Safari's Share menu. */
export type InstallMode = 'button' | 'ios'

export interface InstallPrompt {
  mode: InstallMode | null // null: don't show anything
  install(): void
  dismiss(): void
}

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

function recentlyDismissed(): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISSED_KEY))
    return at > 0 && Date.now() - at < SNOOZE_MS
  } catch {
    return false
  }
}

/** Whether to offer installing the app, and how. Waits a few seconds so it never greets people first. */
export function useInstallPrompt(): InstallPrompt {
  const [ready, setReady] = useState(false)
  const [, setVersion] = useState(0)
  const [dismissed, setDismissed] = useState(recentlyDismissed)

  useEffect(() => {
    const timer = setTimeout(() => setReady(true), SHOW_AFTER_MS)
    const stop = onInstallChange(() => setVersion((v) => v + 1))
    return () => {
      clearTimeout(timer)
      stop()
    }
  }, [])

  function dismiss() {
    setDismissed(true)
    try {
      localStorage.setItem(DISMISSED_KEY, String(Date.now()))
    } catch {
      // storage blocked: it stays hidden until the page is reloaded
    }
  }

  let mode: InstallMode | null = null
  if (ready && !dismissed && !wasInstalled() && !isStandalone()) {
    if (getInstallEvent()) mode = 'button'
    else if (isIosSafari()) mode = 'ios'
  }

  return {
    mode,
    install: () => {
      void promptInstall().then((accepted) => {
        if (!accepted) dismiss()
      })
    },
    dismiss,
  }
}
