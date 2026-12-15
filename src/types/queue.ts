import type { BusStop } from './busStops'

export const INTENSITIES = [
  'no-queue',
  'low-queue',
  'medium-queue',
  'high-queue',
  'extreme-queue',
] as const

export type Intensity = (typeof INTENSITIES)[number]

/** Only the value is sent. The ranges make everyone judge a crowd the same way. */
export const INTENSITY_INFO: Record<
  Intensity,
  { label: string; people: string; level: 'low' | 'medium' | 'high' }
> = {
  'no-queue': { label: 'No crowd', people: '0–6 people', level: 'low' },
  'low-queue': { label: 'Low crowd', people: '7–13 people', level: 'low' },
  'medium-queue': { label: 'Medium crowd', people: '14–40 people', level: 'medium' },
  'high-queue': { label: 'High crowd', people: '41–90 people', level: 'high' },
  'extreme-queue': { label: 'Extreme crowd', people: '91 or more', level: 'high' },
}

export type QueueStatus = 'WAITING' | 'BOARDED' | 'LEFT' | 'SIGNAL_LOST'

export interface Position {
  latitude: number
  longitude: number
}

export interface QueueRecord {
  id: string
  location: BusStop
  queueIntensity: Intensity | null // null only on some very old records
  status: QueueStatus
  timeOfArrival: string // ISO date in UTC
  timeOfDeparture: string | null // null while WAITING and when SIGNAL_LOST
}

/** Whether buses run now, in campus time. The message is ready to show. */
export interface BusAvailability {
  available: boolean
  message: string
}

export interface StartQueueResponse {
  queue: QueueRecord
  rerouted: boolean // true: GPS showed another stop than the one picked, see queue.location
  buses?: BusAvailability // missing on backends from before the service hours
}

export interface Stop extends Position {
  name: BusStop
  radiusMeter: number
}

export interface QueueForecast {
  location: BusStop
  queueIntensity: Intensity | null // null: nobody reported in the last 15 minutes
  serviceStatus?: 'RUNNING' | 'ENDING' | 'CLOSED' // ENDING: the wait goes past the last bus
  buses?: BusAvailability // both missing on backends from before the service hours
  estimatedWaitMinutes: number | null // null: CLOSED, or not enough history yet
  sampleSize: number // how many past waits were found
}

/** How many past waits the backend needs before it predicts (MIN_SAMPLES in QueuePredictionService). */
export const MIN_FORECAST_SAMPLES = 5
