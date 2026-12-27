import type { BusStop } from './busStops'
import type { Intensity, UsualCrowd } from './queue'

// ── Settings: the same shape as PredictionSettings in the backend ──────────

export const DAYS = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
] as const
export type Day = (typeof DAYS)[number]

export type Confidence = 'SURE' | 'FAIRLY_SURE' | 'GUESS'
export type StopType = 'BUSY' | 'FEW_BUSES'

/** The wait is multiplied by this much; 1 changes nothing. */
export interface Belief {
  multiplier: number
  confidence: Confidence
}

export interface StopBelief {
  stop: BusStop
  type: StopType
  normalMinutes: number
  confidence: Confidence
}

export interface PeriodEffect extends Belief {
  stop: BusStop
}

export interface Period {
  id: string
  name: string
  days: Day[]
  start: string // "07:00" in campus time
  end: string
  lectureDaysOnly: boolean
  effects: PeriodEffect[]
}

export interface BusPull extends Belief {
  from: BusStop
  to: BusStop
}

export interface Semester {
  name: string
  start: string // "2026-11-01"
  end: string
  lecturesEnd: string
}

export interface Holiday {
  name: string
  start: string
  end: string
}

/** Every day from start to end, between these times, at these stops. */
export interface CampusEvent {
  name: string
  start: string
  end: string
  from: string // "06:00" in campus time
  until: string
  stops: BusStop[]
}

/** How busy stops usually are, until enough people have reported on such days. */
export interface CrowdRange {
  lowest: Intensity
  highest: Intensity
}

export interface ReportSettings {
  enabled: boolean
  frequency: 'WEEKLY' | 'MONTHLY'
  day: Day
  hour: number
  email: string | null // null or empty: the server's default address
}

export interface PredictionSettings {
  stops: StopBelief[]
  crowdAtBusyStops: Belief
  crowdAtFewBusStops: Belief
  periods: Period[]
  busPulls: BusPull[]
  holiday: Belief // how waits change on a break or holiday
  event: Belief
  semesters: Semester[]
  holidays: Holiday[]
  events: CampusEvent[]
  breakCrowd: CrowdRange
  eventCrowd: CrowdRange
  ignoreLeftUnderMinutes: number
  report: ReportSettings
}

export interface SettingsView {
  version: number
  savedAt: string | null // null: nobody has saved anything yet
  defaultReportEmail: string
  settings: PredictionSettings
}

// ── Results ────────────────────────────────────────────────────────────────

export interface Score {
  waits: number
  averageError: number // minutes
  withinFive: number // percent
  bias: number
}

/** What passengers see: a close range around the median or the model, whichever is used at that stop. */
export interface Shown {
  minutes: number
  low: number
  high: number
  method: 'MEDIAN' | 'MODEL'
}

export interface Accuracy {
  shown: Score | null
  shownCoverage: number | null // percent of waits inside the close range
  model: Score | null
  /** On the waits the median also predicted: compare these two only. */
  modelShared: Score | null
  median: Score | null
  rangeCoverage: number | null // percent of waits inside the model's own wide range, aims for 80
}

export interface StopNow {
  location: BusStop
  crowd: Intensity | null
  usualCrowd: UsualCrowd | null // null when there is a report
  busesRunning: boolean
  shown: Shown | null
  medianMinutes: number | null
  medianWaits: number
  modelMinutes: number | null
  modelLow: number | null
  modelHigh: number | null
}

export interface CheckedWait {
  arrivedAt: string
  location: BusStop
  period: string
  actual: number
  model: number
  low: number
  high: number
  median: number | null
  shown: Shown
}

export interface LearnedEffect {
  key: string
  label: string
  belief: number
  mean: number // on a log scale
  uses: number
}

export interface PredictionOverview {
  generatedAt: string
  training: { trainedAt: string; trainedFrom: string; boarded: number; atLeast: number }
  advice: {
    verdict: 'COLLECTING' | 'GOOD' | 'NEEDS_ATTENTION'
    text: string
    checked: number
    needed: number
  }
  now: StopNow[]
  live: Accuracy
  replay: Accuracy
  source: 'LIVE' | 'REPLAY'
  stops: { name: string; accuracy: Accuracy }[]
  periods: { name: string; accuracy: Accuracy }[]
  weeks: { start: string; accuracy: Accuracy }[]
  recent: CheckedWait[]
  effects: LearnedEffect[]
  observations: string[]
}

/** How often a stop's real waits fell inside the range shown. */
export interface StopAccuracy {
  location: BusStop
  insideRangePercent: number | null // null: too few waits checked
  checkedWaits: number
}

/** What passengers are told about the estimates they see. */
export interface PublicAccuracy {
  status: 'LEARNING' | 'MEASURED'
  averageErrorMinutes: number | null
  withinFivePercent: number | null
  checkedWaits: number
  recordedWaits: number
  nextMilestone: number
  earlierErrorMinutes: number | null
  recentErrorMinutes: number | null
  stops?: StopAccuracy[] // missing on backends from before the accuracy per stop
}

/** Checked waits the backend needs before it states an accuracy (MIN_CHECKED in OverviewService). */
export const MIN_CHECKED_WAITS = 10
