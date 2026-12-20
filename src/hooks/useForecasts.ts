import { useEffect, useState } from 'react'
import { getForecast, getStops } from '../services/queueService'
import type { BusStop } from '../types/busStops'
import type { QueueForecast } from '../types/queue'

const REFRESH_MS = 60_000

export interface Forecasts {
  status: 'loading' | 'ready' | 'error'
  /** Stops an admin has placed. Queues can only be started at these. */
  stops: BusStop[]
  byStop: Partial<Record<BusStop, QueueForecast>>
  /** When byStop was asked for, in epoch milliseconds. */
  requestedAt: number
}

const LOADING: Forecasts = { status: 'loading', stops: [], byStop: {}, requestedAt: 0 }

/**
 * Fetches every stop's forecast about once a minute while the page is visible. Guests can read them too.
 * userId only restarts the fetching when someone signs in or out.
 */
export function useForecasts(userId: string | undefined): Forecasts {
  const [forecasts, setForecasts] = useState<Forecasts>(LOADING)

  useEffect(() => {
    let active = true

    async function refresh() {
      if (document.visibilityState !== 'visible') return
      const requestedAt = Date.now()
      try {
        const stops = (await getStops()).map((stop) => stop.name)
        const results = await Promise.allSettled(stops.map(getForecast))
        if (!active) return
        const byStop: Forecasts['byStop'] = {}
        for (const result of results) {
          if (result.status === 'fulfilled') byStop[result.value.location] = result.value
        }
        setForecasts({ status: 'ready', stops, byStop, requestedAt })
      } catch {
        // Old numbers would be misleading, but which stops exist hardly changes
        if (active) {
          setForecasts((prev) => ({ status: 'error', stops: prev.stops, byStop: {}, requestedAt }))
        }
      }
    }

    void refresh()
    const timer = setInterval(refresh, REFRESH_MS)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      active = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      setForecasts(LOADING)
    }
  }, [userId])

  return forecasts
}
