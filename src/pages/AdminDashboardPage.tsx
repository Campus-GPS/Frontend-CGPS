import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import AdminLayout from '../components/admin/AdminLayout'
import type { AdminPageProps } from '../components/admin/AdminLayout'
import { Bars, Donut, Heatmap } from '../components/admin/Charts'
import DashboardFilters from '../components/admin/DashboardFilters'
import CrowdBar from '../components/CrowdBar'
import { AccuracyPanel, NowPanel } from '../components/predictions/ComparisonPanels'
import ErrorChart from '../components/predictions/ErrorChart'
import { downloadReport, emailReport, getOverview, getSettings } from '../services/predictionService'
import { listQueueLogs } from '../services/queueService'
import { ALL_BUS_STOPS, BUS_STOP_LABELS } from '../types/busStops'
import { MIN_CHECKED_WAITS } from '../types/predictions'
import type { CheckedWait, PredictionOverview, PredictionSettings } from '../types/predictions'
import { INTENSITIES, INTENSITY_INFO } from '../types/queue'
import type { QueueLog, QueueStatus } from '../types/queue'
import {
  accuracyOf,
  averageWait,
  DAY_NAMES,
  daysOf,
  defaultFilters,
  describeNow,
  filtered,
  hourLabel,
  slotsOf,
  weeksOf,
} from '../utils/dashboardStats'
import type { Filters, Timed } from '../utils/dashboardStats'
import { errorMessage } from '../utils/errorMessage'
import { formatRange } from '../utils/queueFormat'
import '../styles/dashboard.css'

const OUTCOMES: { status: QueueStatus; name: string; color: string }[] = [
  { status: 'BOARDED', name: 'Boarded', color: 'var(--crowd-1)' },
  { status: 'LEFT', name: 'Left without a bus', color: 'var(--crowd-5)' },
  { status: 'SIGNAL_LOST', name: 'Signal lost', color: 'var(--crowd-3)' },
  { status: 'WAITING', name: 'Still waiting', color: 'var(--accent)' },
]

const waits = (count: number) => `${count} ${count === 1 ? 'wait' : 'waits'}`
const minutes = (value: number) => `${Math.round(value)} min`
const off = (value: number) => `${value.toFixed(1)} min`

function Card({ title, empty, note, wide, children }: {
  title: string
  /** Shown in place of the chart. */
  empty?: string | false
  note?: string
  wide?: boolean
  children: ReactNode
}) {
  return (
    <section className={`panel dashboard-card ${wide ? 'is-wide' : ''}`}>
      <h2 className="section-title">{title}</h2>
      {empty ? <p className="hint">{empty}</p> : children}
      {!empty && note && <p className="hint">{note}</p>}
    </section>
  )
}

/** Right now, whatever the filters say. */
function NowSection({ overview, waiting, pulls }: {
  overview: PredictionOverview
  waiting: number
  pulls: PredictionSettings['busPulls']
}) {
  return (
    <>
      <section className="panel">
        <h2 className="section-title">What is going on now</h2>
        <p className="now-text">{describeNow(overview.now, waiting, pulls).join(' ')}</p>
      </section>

      <div className="now-stops">
        {overview.now.map((stop) => (
          <div key={stop.location} className="now-stop">
            <h3 className="stop-name">{BUS_STOP_LABELS[stop.location]}</h3>
            <span className="now-wait">
              {stop.busesRunning && stop.modelLow !== null && stop.modelHigh !== null
                ? formatRange({ lowMinutes: Math.round(stop.modelLow), highMinutes: Math.round(stop.modelHigh) })
                : '—'}
            </span>
            <CrowdBar crowd={stop.crowd} />
          </div>
        ))}
      </div>
    </>
  )
}

function WaitCards({ records, filters }: { records: Timed<QueueLog>[]; filters: Filters }) {
  const all = records.map(({ item }) => item)
  const days = daysOf(filters)
  const slots = slotsOf(filters)
  const cell = (day: number, slot: { start: number; end: number }) =>
    averageWait(
      records
        .filter(({ time }) => time.day === day && time.hour >= slot.start && time.hour < slot.end)
        .map(({ item }) => item),
    )
  const longest = days
    .flatMap((day) => slots.map((slot) => ({ day, slot, average: cell(day, slot) })))
    .flatMap(({ day, slot, average }) => (average ? [{ day, slot, ...average }] : []))
    .sort((a, b) => b.minutes - a.minutes)[0]

  const byStop = ALL_BUS_STOPS.map((stop) => ({
    stop,
    average: averageWait(all.filter((record) => record.location === stop)),
  }))
  const slowest = byStop
    .flatMap(({ stop, average }) => (average ? [{ stop, ...average }] : []))
    .sort((a, b) => b.minutes - a.minutes)[0]

  const count = (status: QueueStatus) => all.filter((record) => record.status === status).length
  const crowds = INTENSITIES.map((crowd, index) => ({
    name: INTENSITY_INFO[crowd].label,
    count: all.filter((record) => record.queueIntensity === crowd).length,
    color: `var(--crowd-${index + 1})`,
  }))
  const reports = crowds.reduce((sum, crowd) => sum + crowd.count, 0)
  const packed = crowds[3].count + crowds[4].count

  return (
    <>
      <Card
        wide
        title="When are waits longest?"
        empty={!longest && 'Nobody boarded in this time.'}
        note={
          longest &&
          `Average minutes until boarding, by time of arrival. Longest: ${DAY_NAMES[longest.day]} ${hourLabel(longest.slot.start)} to ${hourLabel(longest.slot.end)}, ${minutes(longest.minutes)} from ${waits(longest.waits)}.`
        }
      >
        <Heatmap days={days} slots={slots} cell={cell} />
      </Card>

      <Card
        title="Which stop waits longest?"
        empty={!slowest && 'Nobody boarded in this time.'}
        note={slowest && `${BUS_STOP_LABELS[slowest.stop]}, at ${minutes(slowest.minutes)} on average.`}
      >
        <Bars
          format={minutes}
          bars={byStop.map(({ stop, average }) => ({
            name: BUS_STOP_LABELS[stop],
            value: average?.minutes ?? null,
            note: waits(average?.waits ?? 0),
          }))}
        />
      </Card>

      <Card
        title="Do people get a bus?"
        empty={all.length === 0 && 'No queue records in this time.'}
        note={`${count('BOARDED')} of ${all.length} boarded, ${count('LEFT')} left without a bus.`}
      >
        <Donut unit="queues" slices={OUTCOMES.map(({ status, name, color }) => ({ name, color, count: count(status) }))} />
      </Card>

      <Card
        title="How full are the stops?"
        empty={reports === 0 && 'No crowd reports in this time.'}
        note={`${packed} of ${reports} reports said high or extreme.`}
      >
        <Donut unit="reports" slices={crowds} />
      </Card>
    </>
  )
}

/** Older against newer predictions. Says nothing from too few. */
function progress(checked: CheckedWait[]): string {
  if (checked.length < 2 * MIN_CHECKED_WAITS) {
    return `Only ${waits(checked.length)} checked here, too few to call it a trend.`
  }
  const half = Math.floor(checked.length / 2)
  const older = accuracyOf(checked.slice(0, half)).model?.averageError ?? 0
  const newer = accuracyOf(checked.slice(half)).model?.averageError ?? 0
  return `The model was off by ${off(older)} in the older half of these waits and by ${off(newer)} in the newer half.`
}

function AccuracyCards({ checked, overview }: { checked: Timed<CheckedWait>[]; overview: PredictionOverview }) {
  const inOrder = checked.map(({ item }) => item).sort((a, b) => a.arrivedAt.localeCompare(b.arrivedAt))
  const all = accuracyOf(inOrder)
  const none = inOrder.length === 0 && 'No checked predictions in this time.'
  const basis =
    overview.source === 'LIVE'
      ? 'Predictions made before the wait was known.'
      : 'Past waits predicted afterwards, until 10 live predictions have been checked.'

  return (
    <>
      <Card
        title="Can we trust the predictions?"
        empty={none}
        note={`${Math.round(all.rangeCoverage ?? 0)}% of ${waits(inOrder.length)} fell inside the range; it aims for 80%. ${basis}`}
      >
        <div className="chart-legend">
          <span>Model</span>
          <span className="legend-median">Median</span>
        </div>
        <p className="hint">
          {all.modelShared && all.median
            ? `Average error on the ${waits(all.median.waits)} both could predict:`
            : 'The median had too few past waits to predict any of these.'}
        </p>
        {all.modelShared && all.median ? (
          <Bars
            format={off}
            bars={[
              { name: 'Model', value: all.modelShared.averageError, note: '' },
              { name: 'Median', value: all.median.averageError, note: '', color: 'var(--warning)' },
            ]}
          />
        ) : null}
        <p className="hint">Model error by bus stop, on every wait it was checked against:</p>
        <Bars
          format={off}
          bars={ALL_BUS_STOPS.map((stop) => {
            const model = accuracyOf(inOrder.filter((wait) => wait.location === stop)).model
            return { name: BUS_STOP_LABELS[stop], value: model?.averageError ?? null, note: waits(model?.waits ?? 0) }
          })}
        />
      </Card>

      <Card wide title="Is it getting better?" empty={none} note={`Average error by week, in minutes. Lower is better. ${progress(inOrder)}`}>
        <ErrorChart weeks={weeksOf(checked)} />
      </Card>
    </>
  )
}

export default function AdminDashboardPage({ onNavigate, user }: AdminPageProps) {
  const [records, setRecords] = useState<QueueLog[] | null>(null)
  const [overview, setOverview] = useState<PredictionOverview | null>(null)
  const [pulls, setPulls] = useState<PredictionSettings['busPulls']>([])
  const [filters, setFilters] = useState<Filters>(defaultFilters)
  const [reloadKey, setReloadKey] = useState(0)
  const [busy, setBusy] = useState<'downloading' | 'sending' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const load = <T,>(request: Promise<T>, show: (data: T) => void) =>
      request
        .then((data) => {
          if (active) show(data)
        })
        .catch((err: unknown) => {
          if (active) setError(errorMessage(err))
        })
    // Apart from each other: the waits are worth seeing when there is no trained model yet
    void load(listQueueLogs(), setRecords)
    void load(getOverview(), setOverview)
    void load(getSettings(), (view) => setPulls(view.settings.busPulls))
    return () => {
      active = false
    }
  }, [reloadKey])

  async function run(action: 'downloading' | 'sending', work: () => Promise<string | null>) {
    setBusy(action)
    setError(null)
    setNotice(null)
    try {
      setNotice(await work())
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  const shown = records && filtered(records, (record) => record.timeOfArrival, filters)
  const checked = overview && filtered(overview.recent, (wait) => wait.arrivedAt, filters)

  return (
    <AdminLayout
      onNavigate={onNavigate}
      user={user}
      current="/admin"
      intro="What is happening at the stops, and how well the app predicts it. Times are campus time."
      error={error}
      notice={notice}
    >
      {overview && records && (
        <NowSection
          overview={overview}
          waiting={records.filter((record) => record.status === 'WAITING').length}
          pulls={pulls}
        />
      )}

      <section className="panel">
        <div className="panel-header">
          <h2 className="section-title">Choose days and times</h2>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setError(null)
              setReloadKey((key) => key + 1)
            }}
          >
            Refresh data
          </button>
        </div>
        <DashboardFilters filters={filters} onChange={setFilters} onReset={() => setFilters(defaultFilters())} />
        <p className="hint" role="status">
          {shown && records
            ? `The charts below count ${shown.length} of ${records.length} queue records.`
            : !error && 'Loading...'}
        </p>
      </section>

      <div className="dashboard-grid">
        {shown && <WaitCards records={shown} filters={filters} />}
        {checked && overview && <AccuracyCards checked={checked} overview={overview} />}
      </div>

      {overview && (
        <>
          <section className="panel advice">
            <h2 className="section-title">Report</h2>
            <p>{overview.advice.text}</p>
            <ul className="observations">
              {overview.observations.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
            <div className="form-actions">
              <button
                type="button"
                className="btn"
                disabled={busy !== null}
                onClick={() => run('downloading', () => downloadReport().then(() => null))}
              >
                {busy === 'downloading' ? 'Preparing...' : 'Download PDF report'}
              </button>
              <button
                type="button"
                className="btn"
                disabled={busy !== null}
                onClick={() => run('sending', async () => `Report sent to ${(await emailReport()).email}.`)}
              >
                {busy === 'sending' ? 'Sending...' : 'Email the report now'}
              </button>
            </div>
          </section>

          <details className="dashboard-details">
            <summary>All prediction numbers, for every day and time</summary>
            <NowPanel overview={overview} />
            <AccuracyPanel overview={overview} />
          </details>
        </>
      )}
    </AdminLayout>
  )
}
