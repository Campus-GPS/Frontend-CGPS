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
  { label: string; people: string }
> = {
  'no-queue': { label: 'No crowd', people: '0–6 people' },
  'low-queue': { label: 'Low crowd', people: '7–13 people' },
  'medium-queue': { label: 'Medium crowd', people: '14–40 people' },
  'high-queue': { label: 'High crowd', people: '41–90 people' },
  'extreme-queue': { label: 'Extreme crowd', people: '91 or more' },
}

export type QueueStatus = 'WAITING' | 'BOARDED' | 'LEFT' | 'SIGNAL_LOST'

/** What a passenger can say when they stop the queue by hand. Without a tap, GPS decides. */
export type StopOutcome = Extract<QueueStatus, 'BOARDED' | 'LEFT'>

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

/** A record as admins see it, with who waited. */
export interface QueueLog extends QueueRecord {
  passenger: string | null // display name; null when they have none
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

/** A close range around the most likely wait. Many real waits fall outside: the accuracy says how many. */
export interface WaitRange {
  lowMinutes: number
  highMinutes: number
}

/** How busy a stop normally is, from past reports. */
export interface UsualCrowd {
  intensity: Intensity
  aroundNow: boolean // false: too few reports at this hour, so it is for the whole day
}

export interface QueueForecast {
  location: BusStop
  queueIntensity: Intensity | null // null: nobody reported in the last 15 minutes
  usualCrowd?: UsualCrowd | null // to show while queueIntensity is null; missing on older backends
  serviceStatus?: 'RUNNING' | 'ENDING' | 'CLOSED' // ENDING: the wait goes past the last bus
  buses?: BusAvailability // both missing on backends from before the service hours
  estimatedWaitMinutes: number | null // the most likely wait; null: CLOSED, or nothing to go by yet
  sampleSize: number // how many past waits the estimate comes from
  range?: WaitRange | null // missing on backends from before the learned model
}
