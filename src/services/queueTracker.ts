/**
 * Streams the passenger's GPS position over STOMP/WebSocket while their queue record is open, and reports
 * when the server closes the record. The server alone decides when a queue ends.
 */

import { Client } from '@stomp/stompjs'
import { API_BASE, ApiError, getFreshAccessToken } from './apiClient'
import { getCurrentQueue } from './queueService'
import type { QueueRecord } from '../types/queue'
import { isPermissionDenied, readPosition } from '../utils/gps'

const SEND_EVERY_MS = 5_000 // the server skips positions less than 3 seconds apart

export type GpsState = 'ok' | 'searching' | 'denied'

export interface TrackerEvents {
  /** The server closed the record. null: it closed while we were offline, so the result is unknown. */
  onClosed(record: QueueRecord | null): void
  /** Called after every reading. We keep trying, except when permission was denied. */
  onGps(state: GpsState): void
}

/** Start this when a record is open. Returns a function that stops everything. */
export function trackQueue(events: TrackerEvents): () => void {
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined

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
      client.subscribe('/user/queue/status', ({ body }) => close(JSON.parse(body) as QueueRecord))
      client.subscribe('/user/queue/errors', ({ body }) => console.warn('Position rejected', body))
      // The record may have been closed while we were disconnected
      getCurrentQueue()
        .then((record) => {
          if (!record) close(null)
        })
        .catch(() => {}) // the next reconnect checks again
    },
  })

  // The server sends no heartbeats, so a connection that died with the network can look open for minutes
  const reconnect = () => client.forceDisconnect()
  window.addEventListener('online', reconnect)

  async function sendPositions(): Promise<void> {
    try {
      const position = await readPosition()
      if (stopped) return
      events.onGps('ok')
      if (client.connected) {
        client.publish({ destination: '/app/location', body: JSON.stringify(position) })
      }
    } catch (error) {
      if (stopped) return
      const denied = isPermissionDenied(error)
      events.onGps(denied ? 'denied' : 'searching')
      if (denied) return // asking again cannot work
    }
    timer = setTimeout(sendPositions, SEND_EVERY_MS)
  }

  function close(record: QueueRecord | null): void {
    if (stopped) return
    stop()
    events.onClosed(record)
  }

  function stop(): void {
    stopped = true
    clearTimeout(timer)
    window.removeEventListener('online', reconnect)
    void client.deactivate()
  }

  client.activate()
  void sendPositions()
  return stop
}
