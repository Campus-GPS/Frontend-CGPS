/** Bus stop and queue endpoints. All need a signed-in user, the admin ones the ADMIN role. */

import { api } from './apiClient'
import type { BusStop } from '../types/busStops'
import type {
  Intensity,
  Position,
  QueueForecast,
  QueueRecord,
  StartQueueResponse,
  Stop,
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

export const leaveQueue = () => api<QueueRecord>('POST', '/api/queue/leave')

// ── Admin ──────────────────────────────────────────────────────────────────

export const placeStop = (name: BusStop, place: Omit<Stop, 'name'>) =>
  api<Stop>('PUT', `/api/admin/locations/${name}`, place)

export const listQueueRecords = () => api<QueueRecord[]>('GET', '/api/admin/queue')

export const getQueueRecord = (id: string) => api<QueueRecord>('GET', `/api/admin/queue/${id}`)

export const getQueueByBusStop = (stop: BusStop) =>
  api<QueueRecord[]>('GET', `/api/admin/queue/bus-stop/${stop}`)
