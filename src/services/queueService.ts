/** Bus stop and queue endpoints. All need a signed-in user, the admin ones the ADMIN role. */

import { api } from './apiClient'
import type { OfflineQueue, SavedReading } from './offlineStore'
import type { BusStop } from '../types/busStops'
import type {
  Intensity,
  Position,
  QueueForecast,
  QueueLog,
  QueueRecord,
  StartQueueResponse,
  Stop,
  StopOutcome,
} from '../types/queue'

// ── Passenger ──────────────────────────────────────────────────────────────

/** Only the stops an admin has placed on the map. */
export const getStops = () => api<Stop[]>('GET', '/api/locations')

export const getForecast = (stop: BusStop) =>
  api<QueueForecast>('GET', `/api/locations/${stop}/queue`)

export const startQueue = (location: BusStop, queueIntensity: Intensity, position: Position) =>
  api<StartQueueResponse>('POST', '/api/queue/start', { location, queueIntensity, ...position })

/** null when the user is not in a queue. */
export const getCurrentQueue = () => api<QueueRecord | null>('GET', '/api/queue/me')

/** Ends the open record by hand. 404 when GPS already closed it. */
export const stopQueue = (outcome: StopOutcome) =>
  api<QueueRecord>('POST', '/api/queue/stop', { outcome })

/** A queue recorded without internet. Safe to send again: the clientSessionId makes it one record. */
export const uploadOfflineQueue = (queue: OfflineQueue) =>
  api<QueueRecord>('POST', '/api/queue/offline', {
    clientSessionId: queue.clientSessionId,
    location: queue.location,
    queueIntensity: queue.queueIntensity,
    latitude: queue.latitude,
    longitude: queue.longitude,
    startedAt: queue.startedAt,
    readings: queue.readings,
    stop: queue.stop,
    sentAt: new Date().toISOString(),
  })

/** Readings saved while the connection was down. Returns the record as it is now, possibly recovered. */
export const uploadReadings = (recordId: string, readings: SavedReading[]) =>
  api<QueueRecord>('POST', '/api/queue/readings', { recordId, readings, sentAt: new Date().toISOString() })

// ── Admin ──────────────────────────────────────────────────────────────────

export const placeStop = (name: BusStop, place: Omit<Stop, 'name'>) =>
  api<Stop>('PUT', `/api/admin/locations/${name}`, place)

export const listQueueLogs = () => api<QueueLog[]>('GET', '/api/admin/queue')

export const listQueueLogsAt = (stop: BusStop) =>
  api<QueueLog[]>('GET', `/api/admin/queue/bus-stop/${stop}`)
