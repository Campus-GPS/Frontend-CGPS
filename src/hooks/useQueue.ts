import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../services/apiClient'
import { getCurrentQueue, startQueue, stopQueue } from '../services/queueService'
import { clearPending, clearReadingsFor, getPending, markStopped, savePending } from '../services/offlineStore'
import type { OfflineQueue } from '../services/offlineStore'
import { trackOffline, trackQueue } from '../services/queueTracker'
import type { GpsState } from '../services/queueTracker'
import type { BusStop } from '../types/busStops'
import type { BusAvailability, Intensity, Position, QueueRecord, StopOutcome } from '../types/queue'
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
      /** Started without internet: saved on the phone until it can be sent. The record isn't on the server yet. */
      offline?: boolean
    }
  | { kind: 'saved'; record: QueueRecord } // stopped by hand without internet: still to be sent
  | { kind: 'closed'; record: QueueRecord | null } // null: it ended while we were offline

interface Actions {
  start(stop: BusStop, intensity: Intensity): Promise<void>
  stop(outcome: StopOutcome): Promise<void>
  resume(): Promise<void>
}

export interface QueueController {
  view: QueueView
  busy: boolean
  error: string | null
  start(stop: BusStop, intensity: Intensity): void
  /** Ends the queue by hand. Without it, GPS ends the queue. */
  stop(outcome: StopOutcome): void
  /** Starts GPS again after the user allowed location access. */
  retryGps(): void
  /** From the result screen back to the form. */
  dismiss(): void
}

/** What to show for a queue that is only on the phone so far. */
function offlineRecord(queue: OfflineQueue): QueueRecord {
  return {
    id: queue.clientSessionId,
    location: queue.location,
    queueIntensity: queue.queueIntensity,
    status: queue.stop?.outcome ?? 'WAITING',
    timeOfArrival: queue.startedAt,
    timeOfDeparture: queue.stop?.at ?? null,
  }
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

    const user = userId
    let active = true
    let stopTracking: (() => void) | null = null
    let offlineQueue: OfflineQueue | null = null
    let retryTimer: ReturnType<typeof setTimeout> | undefined

    function follow(record: QueueRecord, rerouted = false, buses?: BusAvailability) {
      stopTracking?.()
      offlineQueue = null
      const started = buses && { buses, at: Date.now() }
      setView({ kind: 'waiting', record, rerouted, gps: 'ok', started })
      stopTracking = trackQueue(user, record, {
        onClosed: (closed) => {
          setError(null)
          setView({ kind: 'closed', record: closed })
        },
        onGps: (gps) =>
          setView((v) => (v.kind === 'waiting' && v.gps !== gps ? { ...v, gps } : v)),
      })
    }

    /** Tracks a queue started without internet, until it has been sent to the server. */
    function followOffline(queue: OfflineQueue) {
      stopTracking?.()
      offlineQueue = queue
      const record = offlineRecord(queue)
      setView(
        queue.stop
          ? { kind: 'saved', record }
          : { kind: 'waiting', record, rerouted: false, gps: 'ok', offline: true },
      )
      stopTracking = trackOffline(queue, {
        onUploaded: (record) => {
          if (!active) return
          setError(null)
          if (record.status === 'WAITING') follow(record, record.location !== queue.location)
          else {
            offlineQueue = null
            setView({ kind: 'closed', record })
          }
        },
        onRejected: (message, alreadyInQueue) => {
          if (!active) return
          offlineQueue = null
          if (alreadyInQueue) return void resume() // started again online meanwhile: show that one
          setView({ kind: 'form' })
          setError(`Your offline queue could not be saved: ${message}`)
        },
        onGps: (gps) =>
          setView((v) => (v.kind === 'waiting' && v.gps !== gps ? { ...v, gps } : v)),
      })
    }

    async function startOffline(stop: BusStop, intensity: Intensity, position: Position) {
      const queue: OfflineQueue = {
        kind: 'offline',
        userId: user,
        clientSessionId: crypto.randomUUID(),
        location: stop,
        queueIntensity: intensity,
        latitude: position.latitude,
        longitude: position.longitude,
        startedAt: new Date().toISOString(),
        readings: [],
      }
      try {
        await savePending(queue)
      } catch {
        if (active) setError('Could not connect, and this phone cannot save the queue. Please try again')
        return
      }
      if (active) followOffline(queue)
    }

    async function resume() {
      clearTimeout(retryTimer)
      // A queue saved on this phone comes first: it may not be on the server yet
      const saved = await getPending(user).catch(() => null)
      if (!active) return
      if (saved?.kind === 'offline') return followOffline(saved)
      try {
        const record = await getCurrentQueue()
        if (!active) return
        if (saved?.kind === 'readings' && (!record || record.id === saved.record.id)) {
          // Readings saved for this record still need sending. Even if the server closed it meanwhile, they may
          // recover the wait: the tracker uploads them first, then shows how it ended
          follow(record ?? saved.record)
        } else if (record) {
          follow(record)
        } else {
          stopTracking?.()
          setView({ kind: 'form' })
        }
      } catch {
        if (!active) return
        // No connection, but readings for an open record were being saved: keep saving them
        if (saved?.kind === 'readings') return follow(saved.record)
        // Do not give up: positions must keep flowing if the user is still in a queue
        retryTimer = setTimeout(resume, RESUME_RETRY_MS)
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
      if (!navigator.onLine) return startOffline(stop, intensity, position)
      try {
        const { queue, rerouted, buses } = await startQueue(stop, intensity, position)
        if (active) follow(queue, rerouted, buses)
      } catch (err) {
        if (!active) return
        if (err instanceof ApiError && err.status === 409) return resume() // already in a queue
        if (err instanceof ApiError) return setError(err.message)
        // No connection: record it on the phone. If the server did open it and only the answer was lost, the
        // upload later finds that queue instead
        return startOffline(stop, intensity, position)
      }
    }

    async function stop(outcome: StopOutcome) {
      if (offlineQueue && outcome === 'LEFT') {
        // Not on the server yet: forgetting it here is enough
        stopTracking?.()
        offlineQueue = null
        await clearPending(user).catch(() => {})
        if (active) setView({ kind: 'form' })
        return
      }
      if (offlineQueue) {
        const stopped = await markStopped(offlineQueue, outcome).catch(() => null)
        if (!active) return
        if (stopped) return followOffline(stopped) // sent with the moment of the tap
        // Otherwise it has just reached the server: stop it there
      }
      try {
        const record = await stopQueue(outcome)
        void clearReadingsFor(user, record.id).catch(() => {}) // it has ended: nothing left to send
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
        // Still in the queue and still tracking
        setError(
          err instanceof ApiError
            ? 'Could not stop the queue. Please try again'
            : 'No connection, so the queue could not be stopped yet. Your location still shows when you board',
        )
      }
    }

    actions.current = { start, stop, resume }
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
    stop: (outcome) => run((a) => a.stop(outcome)),
    retryGps: () => run((a) => a.resume()),
    dismiss: () => setView({ kind: 'form' }),
  }
}
