import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../services/apiClient'
import { getCurrentQueue, leaveQueue, startQueue } from '../services/queueService'
import { trackQueue } from '../services/queueTracker'
import type { GpsState } from '../services/queueTracker'
import type { BusStop } from '../types/busStops'
import type { BusAvailability, Intensity, Position, QueueRecord } from '../types/queue'
import { isPermissionDenied, readPosition } from '../utils/gps'

const RESUME_RETRY_MS = 5_000

export type QueueView =
  | { kind: 'checking' }
  | { kind: 'form' }
  | {
      kind: 'waiting'
      record: QueueRecord
      rerouted: boolean
      gps: GpsState
      /** What the server said when the queue started. Unknown after a reload. */
      started?: { buses: BusAvailability; at: number }
    }
  | { kind: 'closed'; record: QueueRecord | null } // null: it ended while we were offline

interface Actions {
  start(stop: BusStop, intensity: Intensity): Promise<void>
  leave(): Promise<void>
  resume(): Promise<void>
}

export interface QueueController {
  view: QueueView
  busy: boolean
  error: string | null
  start(stop: BusStop, intensity: Intensity): void
  leave(): void
  /** Starts GPS again after the user allowed location access. */
  retryGps(): void
  /** From the result screen back to the form. */
  dismiss(): void
}

/**
 * The signed-in user's place in a queue. Picks up an open record after a reload, and tracks it for as long
 * as the calling component is mounted and the same user is signed in.
 */
export function useQueue(userId: string | undefined): QueueController {
  const [view, setView] = useState<QueueView>({ kind: 'checking' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const actions = useRef<Actions | null>(null)

  useEffect(() => {
    if (!userId) return

    let active = true
    let stopTracking: (() => void) | null = null
    let retryTimer: ReturnType<typeof setTimeout> | undefined

    function follow(record: QueueRecord, rerouted = false, buses?: BusAvailability) {
      stopTracking?.()
      const started = buses && { buses, at: Date.now() }
      setView({ kind: 'waiting', record, rerouted, gps: 'ok', started })
      stopTracking = trackQueue({
        onClosed: (closed) => {
          setError(null)
          setView({ kind: 'closed', record: closed })
        },
        onGps: (gps) =>
          setView((v) => (v.kind === 'waiting' && v.gps !== gps ? { ...v, gps } : v)),
      })
    }

    async function resume() {
      clearTimeout(retryTimer)
      try {
        const record = await getCurrentQueue()
        if (!active) return
        if (record) {
          follow(record)
        } else {
          stopTracking?.()
          setView({ kind: 'form' })
        }
      } catch {
        // Do not give up: positions must keep flowing if the user is still in a queue
        if (active) retryTimer = setTimeout(resume, RESUME_RETRY_MS)
      }
    }

    async function start(stop: BusStop, intensity: Intensity) {
      let position: Position
      try {
        position = await readPosition()
      } catch (err) {
        if (active) {
          setError(
            isPermissionDenied(err)
              ? 'Allow location access in your browser to start a queue'
              : 'We could not get your location. Please try again',
          )
        }
        return
      }
      if (!active) return
      try {
        const { queue, rerouted, buses } = await startQueue(stop, intensity, position)
        if (active) follow(queue, rerouted, buses)
      } catch (err) {
        if (!active) return
        if (err instanceof ApiError && err.status === 409) return resume() // already in a queue
        // The server may have opened the record even though its answer was lost
        if (!(err instanceof ApiError)) void resume()
        setError(err instanceof ApiError ? err.message : 'Could not connect. Please try again')
      }
    }

    async function leave() {
      try {
        const record = await leaveQueue()
        if (!active) return
        stopTracking?.()
        setView({ kind: 'closed', record })
      } catch (err) {
        if (!active) return
        if (err instanceof ApiError && err.status === 404) {
          // It had already closed. Keep the result if the server just sent it
          stopTracking?.()
          setView((v) => (v.kind === 'waiting' ? { kind: 'closed', record: null } : v))
          return
        }
        setError('Could not leave the queue. Please try again') // still in the queue and still tracking
      }
    }

    actions.current = { start, leave, resume }
    void resume()

    return () => {
      active = false
      actions.current = null
      clearTimeout(retryTimer)
      stopTracking?.()
      setView({ kind: 'checking' })
      setBusy(false)
      setError(null)
    }
  }, [userId])

  /** Runs one user action at a time. */
  const run = useCallback((action: (a: Actions) => Promise<void>) => {
    const current = actions.current
    if (!current) return
    setBusy(true)
    setError(null)
    void action(current).finally(() => {
      if (actions.current === current) setBusy(false)
    })
  }, [])

  return {
    view,
    busy,
    error,
    start: (stop, intensity) => run((a) => a.start(stop, intensity)),
    leave: () => run((a) => a.leave()),
    retryGps: () => run((a) => a.resume()),
    dismiss: () => setView({ kind: 'form' }),
  }
}
