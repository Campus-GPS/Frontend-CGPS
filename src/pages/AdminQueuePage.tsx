import { useEffect, useState } from 'react'
import LegalLinks from '../components/LegalLinks'
import PlaceStopForm from '../components/PlaceStopForm'
import SiteHeader from '../components/SiteHeader'
import { getQueueByBusStop, listQueueRecords } from '../services/queueService'
import { ALL_BUS_STOPS, BUS_STOP_LABELS } from '../types/busStops'
import type { BusStop } from '../types/busStops'
import { INTENSITY_INFO } from '../types/queue'
import type { QueueRecord, QueueStatus } from '../types/queue'
import type { UserView } from '../services/authService'
import { waitedMinutes } from '../utils/queueFormat'
import '../styles/home.css'
import '../styles/admin.css'

interface AdminQueuePageProps {
  onNavigate: (path: string) => void
  user: UserView | null
}

const STATUS_LABELS: Record<QueueStatus, string> = {
  WAITING: 'Waiting',
  BOARDED: 'Boarded',
  LEFT: 'Left',
  SIGNAL_LOST: 'Signal lost',
}

function formatTime(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString() : '—'
}

function formatWait(record: QueueRecord): string {
  const minutes = waitedMinutes(record)
  return minutes === null ? '—' : `${minutes} min`
}

function crowdLabel(record: QueueRecord): string {
  return record.queueIntensity ? INTENSITY_INFO[record.queueIntensity].label : '—'
}

/** Open records first, then the newest. */
function sortRecords(list: QueueRecord[]): QueueRecord[] {
  return [...list].sort((a, b) => {
    const aWaiting = a.status === 'WAITING'
    const bWaiting = b.status === 'WAITING'
    if (aWaiting !== bWaiting) return aWaiting ? -1 : 1
    return Date.parse(b.timeOfArrival) - Date.parse(a.timeOfArrival)
  })
}

export default function AdminQueuePage({ onNavigate, user }: AdminQueuePageProps) {
  const [filter, setFilter] = useState<BusStop | 'all'>('all')
  const [reloadKey, setReloadKey] = useState(0)
  const [records, setRecords] = useState<QueueRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 4500)
    return () => clearTimeout(t)
  }, [toast])

  useEffect(() => {
    let cancelled = false
    const request = filter === 'all' ? listQueueRecords() : getQueueByBusStop(filter)
    request
      .then((data) => {
        if (cancelled) return
        setRecords(sortRecords(data))
        setError(null)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setRecords([])
        setError(err instanceof Error ? err.message : 'Could not load the records.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [filter, reloadKey])

  function changeFilter(next: BusStop | 'all') {
    setLoading(true)
    setFilter(next)
  }

  function refresh() {
    setLoading(true)
    setReloadKey((key) => key + 1)
  }

  return (
    <div className="page">
      <SiteHeader
        user={user}
        onHome={() => onNavigate('/home')}
        nav={null}
        actions={
          <button type="button" className="btn" onClick={() => onNavigate('/home')}>
            Back to home
          </button>
        }
      />

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}

      <main className="page-main">
        <div className="page-intro">
          <h1>Queues and stops</h1>
        </div>

        <PlaceStopForm onPlaced={(stop) => setToast(`${BUS_STOP_LABELS[stop]} saved`)} />

        {/* ── RECORDS TABLE / MOBILE CARDS ───────────────────── */}
        <section className="panel">
          <div className="panel-header">
            <h2 className="section-title">Queue records</h2>
            <div className="records-tools">
              <select
                className="control"
                aria-label="Filter by bus stop"
                value={filter}
                onChange={(e) => changeFilter(e.target.value as BusStop | 'all')}
              >
                <option value="all">All bus stops</option>
                {ALL_BUS_STOPS.map((stop) => (
                  <option key={stop} value={stop}>
                    {BUS_STOP_LABELS[stop]}
                  </option>
                ))}
              </select>
              <button className="btn" onClick={refresh} disabled={loading}>
                {loading ? 'Loading...' : 'Refresh'}
              </button>
            </div>
            <p className="hint">Passengers create these records and their GPS closes them, so they are read only.</p>
          </div>

          {error && (
            <div className="message message-error" role="alert">
              {error}
            </div>
          )}

          {records.length === 0 && !loading && !error && (
            <p className="hint">No queue records yet.</p>
          )}

          {records.length > 0 && (
            <>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Bus stop</th>
                      <th>Crowd</th>
                      <th>Status</th>
                      <th>Arrived</th>
                      <th>Departed</th>
                      <th>Time in queue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <strong>{BUS_STOP_LABELS[r.location]}</strong>
                        </td>
                        <td>{crowdLabel(r)}</td>
                        <td>
                          <span className={`badge status-${r.status.toLowerCase()}`}>
                            {STATUS_LABELS[r.status]}
                          </span>
                        </td>
                        <td>{formatTime(r.timeOfArrival)}</td>
                        <td>{formatTime(r.timeOfDeparture)}</td>
                        <td>{formatWait(r)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mobile-records-list">
                {records.map((r) => (
                  <div key={r.id} className="mobile-record-card">
                    <div className="mobile-record-top">
                      <strong>{BUS_STOP_LABELS[r.location]}</strong>
                      <span className={`badge status-${r.status.toLowerCase()}`}>
                        {STATUS_LABELS[r.status]}
                      </span>
                    </div>

                    <div className="mobile-record-metrics">
                      <div className="mobile-metric">
                        <span className="mobile-metric-label">Crowd</span>
                        <span className="mobile-metric-value">{crowdLabel(r)}</span>
                      </div>
                      <div className="mobile-metric">
                        <span className="mobile-metric-label">Time in queue</span>
                        <span className="mobile-metric-value">{formatWait(r)}</span>
                      </div>
                      <div className="mobile-metric">
                        <span className="mobile-metric-label">Arrived</span>
                        <span className="mobile-metric-value">{formatTime(r.timeOfArrival)}</span>
                      </div>
                      <div className="mobile-metric">
                        <span className="mobile-metric-label">Departed</span>
                        <span className="mobile-metric-value">{formatTime(r.timeOfDeparture)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </main>

      <footer className="page-footer">
        <span>Campus GPS admin</span>
        <LegalLinks onNavigate={onNavigate} />
      </footer>
    </div>
  )
}
