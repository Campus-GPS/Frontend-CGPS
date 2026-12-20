import { useCallback, useEffect, useState } from 'react'
import { API_BASE, pingServer } from '../services/apiClient'

const RETRY_MS = 3_000
/** An awake server answers sooner than this, so the loading screen does not flash. */
const SHOW_AFTER_MS = 800
/** On localhost a missing backend is normal, so offer to continue almost at once. */
const SLOW_AFTER_MS = /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(API_BASE) ? 5_000 : 120_000
/** After this long in the background the server may have gone to sleep. */
const RECHECK_AFTER_HIDDEN_MS = 10 * 60_000

export interface ServerReady {
  /** The server answered once, or the user chose to continue without it. */
  opened: boolean
  screen: 'hidden' | 'loading' | 'slow'
  /** Continue without the server. Retrying goes on in the background. */
  skip(): void
}

/** Waits for the server, which may need a minute or more to start after being idle. */
export function useServerReady(): ServerReady {
  // No internet: open at once. The app works offline, and a queue can be recorded on the phone
  const [opened, setOpened] = useState(() => !navigator.onLine)
  const [screen, setScreen] = useState<ServerReady['screen']>('hidden')

  useEffect(() => {
    let stopped = false
    let checking = false
    let hiddenAt: number | null = null
    let timers: ReturnType<typeof setTimeout>[] = []

    async function check() {
      if (checking) return
      checking = true
      timers = [
        setTimeout(() => setScreen('loading'), SHOW_AFTER_MS),
        setTimeout(() => setScreen('slow'), SLOW_AFTER_MS),
      ]
      while (!stopped && !(await pingServer())) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_MS))
      }
      checking = false
      if (stopped) return
      timers.forEach(clearTimeout)
      setScreen('hidden')
      setOpened(true)
    }

    function onVisibilityChange() {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now()
      } else if (hiddenAt !== null && Date.now() - hiddenAt >= RECHECK_AFTER_HIDDEN_MS) {
        void check()
      }
    }

    // Without internet the app opened at once (see useState below): there is no server to wait for
    if (navigator.onLine) void check()
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      stopped = true
      timers.forEach(clearTimeout)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  const skip = useCallback(() => {
    setOpened(true)
    setScreen('hidden')
  }, [])

  return { opened, screen, skip }
}
