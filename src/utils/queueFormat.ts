import type { QueueRecord } from '../types/queue'

/** Whole minutes between arrival and departure, or null while there is no departure. */
export function waitedMinutes(record: QueueRecord): number | null {
  if (!record.timeOfDeparture) return null
  const ms = Date.parse(record.timeOfDeparture) - Date.parse(record.timeOfArrival)
  return Math.max(0, Math.round(ms / 60_000))
}

export function formatMinutes(minutes: number): string {
  if (minutes < 1) return 'less than a minute'
  return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
}

/** 65000 -> "1:05", 3665000 -> "1:01:05" */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const pad = (n: number) => n.toString().padStart(2, '0')
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = pad(total % 60)
  return hours > 0 ? `${hours}:${pad(minutes)}:${seconds}` : `${minutes}:${seconds}`
}
