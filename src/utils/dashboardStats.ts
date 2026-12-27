import { BUS_STOP_LABELS } from '../types/busStops'
import type { BusStop } from '../types/busStops'
import type { Accuracy, CheckedWait, PredictionOverview, PredictionSettings, Score } from '../types/predictions'
import type { QueueLog } from '../types/queue'
import { waitedMinutes } from './queueFormat'

/** Everything on the dashboard is in campus time, wherever the admin is. */
const CAMPUS_ZONE = 'Africa/Lagos'
const DAY_MS = 86_400_000

const DAY_CODES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: CAMPUS_ZONE,
  weekday: 'short',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
})

export interface CampusTime {
  date: string // "2026-12-27"
  day: number // 0 is Monday
  hour: number
}

export function campusTime(at: number | string): CampusTime {
  const parts = Object.fromEntries(clock.formatToParts(new Date(at)).map((p) => [p.type, p.value]))
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    day: DAY_CODES.indexOf(parts.weekday),
    hour: Number(parts.hour),
  }
}

// ── Filters ────────────────────────────────────────────────────────────────

export type Dates = 'all' | '7' | '30' | 'one'
export type Weekdays = 'every' | 'weekdays' | 'weekend' | `${number}`

export interface Filters {
  dates: Dates
  date: string // for dates "one"
  weekdays: Weekdays
  from: number // hour
  until: number // hour, not included
  gap: number // hours per column
}

/** Buses run from 6 to 22. */
export const defaultFilters = (): Filters => ({
  dates: 'all',
  date: campusTime(Date.now()).date,
  weekdays: 'every',
  from: 6,
  until: 22,
  gap: 2,
})

function dayMatches(weekdays: Weekdays, day: number): boolean {
  if (weekdays === 'every') return true
  if (weekdays === 'weekdays') return day < 5
  if (weekdays === 'weekend') return day >= 5
  return Number(weekdays) === day
}

export interface Timed<T> {
  item: T
  time: CampusTime
}

/** The items whose arrival fits the filters, with that arrival in campus time. */
export function filtered<T>(items: T[], arrivedAt: (item: T) => string, f: Filters): Timed<T>[] {
  const firstDate =
    f.dates === '7' || f.dates === '30' ? campusTime(Date.now() - (Number(f.dates) - 1) * DAY_MS).date : ''
  return items
    .map((item) => ({ item, time: campusTime(arrivedAt(item)) }))
    .filter(
      ({ time }) =>
        (f.dates === 'one' ? time.date === f.date : time.date >= firstDate && dayMatches(f.weekdays, time.day)) &&
        time.hour >= f.from &&
        time.hour < f.until,
    )
}

/** The days a filter leaves, for the rows of the heatmap. */
export function daysOf(f: Filters): number[] {
  if (f.dates === 'one') return [new Date(`${f.date}T12:00:00Z`).getUTCDay()].map((day) => (day + 6) % 7)
  return DAY_NAMES.map((_, day) => day).filter((day) => dayMatches(f.weekdays, day))
}

export const hourLabel = (hour: number) =>
  hour % 24 === 0 ? '12am' : hour === 12 ? '12pm' : hour < 12 ? `${hour}am` : `${hour - 12}pm`

export interface Slot {
  start: number
  end: number
}

export const slotsOf = ({ from, until, gap }: Filters): Slot[] =>
  Array.from({ length: Math.ceil((until - from) / gap) }, (_, i) => ({
    start: from + i * gap,
    end: Math.min(from + (i + 1) * gap, until),
  }))

// ── Waits ──────────────────────────────────────────────────────────────────

export interface Average {
  minutes: number
  waits: number
}

/** Only people who boarded: nobody knows how long the others would have waited. */
export function averageWait(records: QueueLog[]): Average | null {
  const waits = records.filter((r) => r.status === 'BOARDED').flatMap((r) => waitedMinutes(r) ?? [])
  return waits.length === 0
    ? null
    : { minutes: waits.reduce((sum, wait) => sum + wait, 0) / waits.length, waits: waits.length }
}

// ── Accuracy, counted as Scores does in the backend ────────────────────────

function score(waits: CheckedWait[], predicted: (wait: CheckedWait) => number): Score | null {
  if (waits.length === 0) return null
  const off = waits.map((wait) => predicted(wait) - wait.actual)
  const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0)
  return {
    waits: waits.length,
    averageError: total(off.map(Math.abs)) / waits.length,
    withinFive: (100 * off.filter((value) => Math.abs(value) <= 5).length) / waits.length,
    bias: total(off) / waits.length,
  }
}

export function accuracyOf(waits: CheckedWait[]): Accuracy {
  const shared = waits.filter((wait) => wait.median !== null)
  const percent = (inside: CheckedWait[]) => (waits.length === 0 ? null : (100 * inside.length) / waits.length)
  return {
    shown: score(waits, (wait) => wait.shown.minutes),
    // Passengers see whole minutes, so the real wait is rounded too
    shownCoverage: percent(
      waits.filter(({ actual, shown }) => {
        const real = Math.max(1, Math.round(actual))
        return real >= shown.low && real <= shown.high
      }),
    ),
    model: score(waits, (wait) => wait.model),
    modelShared: score(shared, (wait) => wait.model),
    median: score(shared, (wait) => wait.median ?? 0),
    rangeCoverage: percent(waits.filter((wait) => wait.actual >= wait.low && wait.actual <= wait.high)),
  }
}

/** By week, from the Monday, oldest first. */
export function weeksOf(waits: Timed<CheckedWait>[]): PredictionOverview['weeks'] {
  const weeks = new Map<string, CheckedWait[]>()
  for (const { item, time } of waits) {
    const monday = new Date(Date.parse(`${time.date}T00:00:00Z`) - time.day * DAY_MS).toISOString().slice(0, 10)
    weeks.set(monday, [...(weeks.get(monday) ?? []), item])
  }
  return [...weeks]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([start, items]) => ({ start, accuracy: accuracyOf(items) }))
}

// ── Now, in words ──────────────────────────────────────────────────────────

function listed(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

const labels = (stops: BusStop[]) => listed(stops.map((stop) => BUS_STOP_LABELS[stop]))

export function describeNow(
  now: PredictionOverview['now'],
  waiting: number,
  pulls: PredictionSettings['busPulls'],
): string[] {
  const people =
    waiting === 0 ? 'Nobody is in a queue with the app.' : `${waiting} ${waiting === 1 ? 'person is' : 'people are'} in a queue with the app.`
  if (now.every((stop) => !stop.busesRunning)) return ['No buses run at this hour.', people]

  const busy = now.filter((s) => s.crowd === 'high-queue' || s.crowd === 'extreme-queue').map((s) => s.location)
  const unknown = now.filter((s) => s.crowd === null).map((s) => s.location)
  const lines: string[] = []
  if (busy.length > 0) {
    lines.push(`${labels(busy)} ${busy.length === 1 ? 'has' : 'have'} a long queue.`)
    for (const from of busy) {
      const drained = pulls.filter((p) => p.from === from && p.multiplier > 1 && !busy.includes(p.to)).map((p) => p.to)
      if (drained.length > 0) {
        lines.push(`Going by your settings, ${BUS_STOP_LABELS[from]} may be taking buses from ${labels(drained)}.`)
      }
    }
  } else if (unknown.length < now.length) {
    lines.push('No stop has reported a long queue in the last 15 minutes.')
  }
  if (unknown.length > 0) {
    lines.push(
      unknown.length === now.length
        ? 'Nobody has reported a crowd in the last 15 minutes.'
        : `No crowd report in the last 15 minutes from ${labels(unknown)}.`,
    )
  }
  return [...lines, people]
}
