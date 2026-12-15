import { useEffect } from 'react'

/** Keeps the screen on while active, where the browser supports it. */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return

    let released = false
    let lock: WakeLockSentinel | null = null

    async function request() {
      if (document.visibilityState !== 'visible') return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (released) void next.release()
        else lock = next
      } catch {
        // Refused, for example on low battery: the queue works without it
      }
    }

    // The browser drops the lock when the page is hidden
    document.addEventListener('visibilitychange', request)
    void request()

    return () => {
      released = true
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
    }
  }, [active])
}
