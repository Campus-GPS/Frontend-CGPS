/**
 * Admin queue service — connects to the /api/admin/queue endpoints.
 * All calls require the ADMIN role (Bearer token with role ADMIN).
 */

import { api } from './apiClient'
import { BUS_STOP_LABELS, type BusStop } from '../types/busStops'

// ── Types ──────────────────────────────────────────────────────────────────

/** Shape returned by every queue endpoint. */
export interface QueueData {
  id: string
  queueLength: number
  location: string              // bus stop name as stored
  timeOfArrival: string         // ISO-8601 UTC
  timeOfDeparture: string | null
}

/** What we send to create a new record. */
export interface CreateQueueInput {
  queueLength: number
  location: string              // the enum value, e.g. "campus-gate"
  timeOfArrival: string         // ISO-8601 UTC
}

/** Duration response. */
export interface QueueDuration {
  totalMinutes: number
}

// ── Helpers ────────────────────────────────────────────────────────────────

function busStopLabel(location: string): string {
  // Try to match the raw backend location to a known label
  const entry = Object.entries(BUS_STOP_LABELS).find(
    ([value]) => value.toLowerCase() === location.toLowerCase()
      || BUS_STOP_LABELS[value as BusStop].toLowerCase() === location.toLowerCase(),
  )
  return entry ? entry[1] : location
}

export { busStopLabel }

// ── API calls ──────────────────────────────────────────────────────────────

/** Create a queue record (POST /api/admin/queue). */
export async function createQueueRecord(input: CreateQueueInput): Promise<QueueData> {
  const res = await api('/api/admin/queue', {
    method: 'POST',
    body: JSON.stringify(input),
  })

  if (res.status === 201 || res.ok) {
    return (await res.json()) as QueueData
  }

  const err = await res.json().catch(() => null)
  throw new Error(
    (err as Record<string, string>)?.detail ||
    (err as Record<string, string>)?.message ||
    `Failed to create record (${res.status})`,
  )
}

/** List all queue records (GET /api/admin/queue). */
export async function listQueueRecords(): Promise<QueueData[]> {
  const res = await api('/api/admin/queue')
  if (res.ok) return (await res.json()) as QueueData[]
  return []
}

/** Get one queue record (GET /api/admin/queue/{id}). */
export async function getQueueRecord(id: string): Promise<QueueData | null> {
  const res = await api(`/api/admin/queue/${id}`)
  if (res.ok) return (await res.json()) as QueueData
  return null
}

/** Records for a bus stop (GET /api/admin/queue/bus-stop/{busStop}). */
export async function getQueueByBusStop(busStop: string): Promise<QueueData[]> {
  const res = await api(`/api/admin/queue/bus-stop/${encodeURIComponent(busStop)}`)
  if (res.ok) return (await res.json()) as QueueData[]
  return []
}

/** Record departure time (PATCH /api/admin/queue/{id}/departure). */
export async function recordDeparture(
  id: string,
  timeOfDeparture: string,
): Promise<QueueData> {
  const res = await api(`/api/admin/queue/${id}/departure`, {
    method: 'PATCH',
    body: JSON.stringify({ timeOfDeparture }),
  })

  if (res.ok) return (await res.json()) as QueueData

  const err = await res.json().catch(() => null)
  throw new Error(
    (err as Record<string, string>)?.detail ||
    (err as Record<string, string>)?.message ||
    `Failed to record departure (${res.status})`,
  )
}

/** Get queue duration in minutes (GET /api/admin/queue/{id}/duration). */
export async function getQueueDuration(id: string): Promise<number | null> {
  const res = await api(`/api/admin/queue/${id}/duration`)
  if (res.ok) {
    const data = (await res.json()) as QueueDuration
    return data.totalMinutes
  }
  return null
}
