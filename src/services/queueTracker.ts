/**
 * Streams the passenger's GPS position over STOMP/WebSocket while their queue record is open, and reports
 * when the server closes the record. A queue ends when the server sees it in the positions, or when the passenger
 * taps stop (useQueue).
 *
 * Without a connection, readings are saved on the phone (offlineStore) with the time they were taken, and uploaded
 * when the connection is back. The server replays them, so the wait still counts.
 */

import { Client } from '@stomp/stompjs'
import { API_BASE, ApiError, getFreshAccessToken } from './apiClient'
import { getCurrentQueue, uploadOfflineQueue, uploadReadings } from './queueService'
import { appendReading, clearReadingsFor, finishUpload, getPending, readingNow } from './offlineStore'
import type { OfflineQueue } from './offlineStore'
import type { QueueRecord } from '../types/queue'
import { isPermissionDenied, readPosition } from '../utils/gps'

const SEND_EVERY_MS = 5_000 // the server skips positions less than 3 seconds apart
const UPLOAD_RETRY_MS = 30_000

export type GpsState = 'ok' | 'searching' | 'denied'

export interface TrackerEvents {
  /** The server closed the record. null: it closed while we were offline, so the result is unknown. */
  onClosed(record: QueueRecord | null): void
  /** Called after every reading. We keep trying, except when permission was denied. */
  onGps(state: GpsState): void
}

/** A GPS failure, as opposed to a storage one. */
function isGpsError(error: unknown): boolean {
  return typeof (error as GeolocationPositionError | null)?.code === 'number' && !(error instanceof DOMException)
}

/** Start this when a record is open. Returns a function that stops everything. */
export function trackQueue(userId: string, record: QueueRecord, events: TrackerEvents): () => void {
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let catchingUp: Promise<void> | null = null
  // True while saved readings wait for upload: new ones are saved behind them, so the order stays right.
  // Starts true: readings saved before a reload are uploaded first
  let buffering = true

  const client = new Client({
    brokerURL: `${API_BASE.replace(/^http/, 'ws')}/ws`,
    reconnectDelay: 5_000,
    // Runs before every (re)connect. The server closes the connection when the token expires, about every
    // 15 minutes. That is normal: the client reconnects by itself with a new token.
    beforeConnect: async () => {
      try {
        client.connectHeaders = { Authorization: `Bearer ${await getFreshAccessToken()}` }
      } catch (error) {
        // The API client reports the expired session. Anything else is a network problem: connecting fails
        // and is tried again.
        if (error instanceof ApiError && error.status === 401) stop()
      }
    },
    onConnect: () => {
      client.subscribe('/user/queue/status', ({ body }) => {
        const closed = JSON.parse(body) as QueueRecord
        // Lost signal: a fresh position may still show how it ended, or that they are still waiting
        if (closed.status === 'SIGNAL_LOST') void catchUp(closed)
        else close(closed)
      })
      client.subscribe('/user/queue/errors', ({ body }) => console.warn('Position rejected', body))
      // Send what was saved, plus a fresh position, so the server can recover a record it closed while we were away
      void catchUp(null)
    },
  })

  // The server sends no heartbeats, so a connection that died with the network can look open for minutes
  const reconnect = () => client.forceDisconnect()
  window.addEventListener('online', reconnect)

  // Phones pause the page while it's hidden or locked: send a position as soon as it's back
  const onVisible = () => {
    if (document.visibilityState === 'visible' && !stopped) void sendPositions()
  }
  document.addEventListener('visibilitychange', onVisible)

  async function sendPositions(): Promise<void> {
    clearTimeout(timer)
    try {
      const position = await readPosition()
      if (stopped) return
      events.onGps('ok')
      if (client.connected && !buffering) {
        client.publish({ destination: '/app/location', body: JSON.stringify(position) })
      } else {
        buffering = true
        await appendReading(userId, record, readingNow(position))
        if (client.connected) void catchUp(null)
      }
    } catch (error) {
      if (stopped) return
      if (isGpsError(error)) {
        const denied = isPermissionDenied(error)
        events.onGps(denied ? 'denied' : 'searching')
        if (denied) return // asking again cannot work
      }
      // Otherwise saving failed (storage blocked or full): carry on
    }
    if (!stopped) timer = setTimeout(sendPositions, SEND_EVERY_MS)
  }

  /**
   * Uploads saved readings plus a fresh position, and acts on the record the server returns. `closed` is the
   * SIGNAL_LOST record the server just sent, used when nothing can be uploaded.
   */
  function catchUp(closed: QueueRecord | null): Promise<void> {
    catchingUp ??= (async () => {
      try {
        const fresh = await readPosition().catch(() => null)
        if (stopped) return
        if (fresh) await appendReading(userId, record, readingNow(fresh))
        const pending = await getPending(userId)
        const readings =
          pending?.kind === 'readings' && pending.record.id === record.id ? pending.readings : []
        if (readings.length === 0) {
          buffering = false
          // No position to send: just ask whether the record is still open
          if (closed) return close(closed)
          const open = await getCurrentQueue()
          if (!open) close(null)
          return
        }
        const current = await uploadReadings(record.id, readings)
        await finishUpload(userId, readings.length, current.status === 'WAITING' ? current : null)
        buffering = (await getPending(userId)) !== null
        if (current.status !== 'WAITING') close(current)
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          await finishUpload(userId, Number.MAX_SAFE_INTEGER, null)
          close(null)
        } else if (closed) {
          close(closed)
        }
        // Otherwise a network problem: the readings stay saved and the next connect tries again
      } finally {
        catchingUp = null
      }
    })()
    return catchingUp
  }

  function close(closedRecord: QueueRecord | null): void {
    if (stopped) return
    stop()
    void clearReadingsFor(userId, record.id).catch(() => {}) // it has ended: nothing left to send
    events.onClosed(closedRecord)
  }

  function stop(): void {
    stopped = true
    clearTimeout(timer)
    window.removeEventListener('online', reconnect)
    document.removeEventListener('visibilitychange', onVisible)
    void client.deactivate()
  }

  client.activate()
  void sendPositions()
  return stop
}

export interface OfflineEvents {
  /** The server recorded the queue. WAITING: carry on with trackQueue. */
  onUploaded(record: QueueRecord): void
  /** The server refused it, for example because the position wasn't at a stop. The saved queue is gone. */
  onRejected(message: string, alreadyInQueue: boolean): void
  onGps(state: GpsState): void
}

/**
 * A queue started without internet. Saves a GPS reading every 5 seconds, and uploads the whole queue as soon as
 * there's a connection. One that was stopped by hand only needs sending, so it takes no more readings.
 * Returns a function that stops everything; the saved queue stays.
 */
export function trackOffline(queue: OfflineQueue, events: OfflineEvents): () => void {
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let uploading = false

  async function readLoop(): Promise<void> {
    if (queue.stop) return
    clearTimeout(timer)
    try {
      const position = await readPosition()
      if (stopped) return
      events.onGps('ok')
      await appendReading(queue.userId, null, readingNow(position))
    } catch (error) {
      if (stopped) return
      if (isGpsError(error)) {
        const denied = isPermissionDenied(error)
        events.onGps(denied ? 'denied' : 'searching')
        if (denied) return
      }
    }
    if (!stopped) timer = setTimeout(readLoop, SEND_EVERY_MS)
  }

  async function upload(): Promise<void> {
    if (stopped || uploading || !navigator.onLine) return
    uploading = true
    try {
      const saved = await getPending(queue.userId)
      if (saved?.kind !== 'offline' || saved.clientSessionId !== queue.clientSessionId) return
      const record = await uploadOfflineQueue(saved)
      if (stopped) return
      // Readings taken during the upload go to the record if it's still open
      await finishUpload(queue.userId, saved.readings.length, record.status === 'WAITING' ? record : null)
      stop()
      events.onUploaded(record)
    } catch (error) {
      if (stopped || !(error instanceof ApiError)) return // no connection after all: try again later
      if (error.status === 400 || error.status === 409) {
        await finishUpload(queue.userId, Number.MAX_SAFE_INTEGER, null)
        stop()
        events.onRejected(error.message, error.status === 409)
      }
      // 5xx and the rest: the server may be starting. Try again later
    } finally {
      uploading = false
    }
  }

  const onOnline = () => void upload()
  const onVisible = () => {
    if (document.visibilityState !== 'visible' || stopped) return
    void readLoop() // the page was paused: take a reading now
    void upload()
  }
  window.addEventListener('online', onOnline)
  document.addEventListener('visibilitychange', onVisible)
  // navigator.onLine can say "online" on a network that reaches nothing, so keep trying now and then
  const retry = setInterval(() => void upload(), UPLOAD_RETRY_MS)

  function stop(): void {
    stopped = true
    clearTimeout(timer)
    clearInterval(retry)
    window.removeEventListener('online', onOnline)
    document.removeEventListener('visibilitychange', onVisible)
  }

  void readLoop()
  void upload()
  return stop
}
