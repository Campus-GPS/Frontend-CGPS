import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  createQueueRecord,
  listQueueRecords,
  recordDeparture,
  getQueueDuration,
  busStopLabel,
} from '../services/queueService'
import type { QueueData } from '../services/queueService'
import { ALL_BUS_STOPS, BUS_STOP_LABELS } from '../types/busStops'
import type { BusStop } from '../types/busStops'
import type { UserView } from '../services/authService'
import '../styles/admin.css'

interface AdminQueuePageProps {
  onNavigate: (path: string) => void
  user: UserView | null
}

function toLocalDatetime(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  // Format for datetime-local input: YYYY-MM-DDTHH:mm
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function formatTime(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString()
}

function nowLocalDatetime(): string {
  return toLocalDatetime(new Date().toISOString())
}

function sortRecords(list: QueueData[]): QueueData[] {
  return [...list].sort((a, b) => {
    const aPending = !a.timeOfDeparture
    const bPending = !b.timeOfDeparture
    if (aPending !== bPending) return aPending ? -1 : 1
    return new Date(b.timeOfArrival).getTime() - new Date(a.timeOfArrival).getTime()
  })
}

export default function AdminQueuePage({ onNavigate, user }: AdminQueuePageProps) {
  // ── Form state ─────────────────────────────────────────────
  const [busStop, setBusStop] = useState<BusStop>(ALL_BUS_STOPS[0])
  const [numOnQueue, setNumOnQueue] = useState<number>(0)
  const [arrivalTime, setArrivalTime] = useState(nowLocalDatetime())
  const [submitting, setSubmitting] = useState(false)
  const [formFeedback, setFormFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  // ── Records state ──────────────────────────────────────────
  const [records, setRecords] = useState<QueueData[]>([])
  const [loading, setLoading] = useState(true)
  const [stoppingId, setStoppingId] = useState<string | null>(null)

  // ── Durations cache ────────────────────────────────────────
  const [durations, setDurations] = useState<Record<string, number | null>>({})

  // ── Toast ──────────────────────────────────────────────────
  const [toast, setToast] = useState<string | null>(null)
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 4500)
      return () => clearTimeout(t)
    }
  }, [toast])

  // ── Load records ───────────────────────────────────────────
  async function loadRecords() {
    setLoading(true)
    try {
      const data = await listQueueRecords()
      setRecords(sortRecords(data))
      const durationPromises: Promise<void>[] = []
      for (const r of data) {
        if (r.timeOfDeparture && !durations[r.id]) {
          durationPromises.push(
            getQueueDuration(r.id).then((mins) => {
              setDurations((prev) => ({ ...prev, [r.id]: mins }))
            }),
          )
        }
      }
      await Promise.all(durationPromises)
    } catch {
      // silent
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    async function init() {
      try {
        const data = await listQueueRecords()
        if (cancelled) return
        setRecords(sortRecords(data))
        const durationPromises: Promise<void>[] = []
        for (const r of data) {
          if (r.timeOfDeparture) {
            durationPromises.push(
              getQueueDuration(r.id).then((mins) => {
                if (!cancelled) {
                  setDurations((prev) => ({ ...prev, [r.id]: mins }))
                }
              }),
            )
          }
        }
        await Promise.all(durationPromises)
      } catch {
        // silent
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }
    void init()
    return () => {
      cancelled = true
    }
  }, [])

  // ── Create record ─────────────────────────────────────────
  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (numOnQueue < 0) {
      setFormFeedback({ kind: 'err', text: 'Number in queue must be 0 or more.' })
      return
    }
    if (!arrivalTime) {
      setFormFeedback({ kind: 'err', text: 'Please enter the arrival time.' })
      return
    }
    setFormFeedback(null)
    setSubmitting(true)
    try {
      const created = await createQueueRecord({
        queueLength: numOnQueue,
        location: busStop,
        timeOfArrival: new Date(arrivalTime).toISOString(),
      })
      setRecords((prev) => sortRecords([created, ...prev]))
      setToast(`✅ Queue record created for ${busStopLabel(created.location)}`)
      setNumOnQueue(0)
      setArrivalTime(nowLocalDatetime())
    } catch (err: unknown) {
      setFormFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to create record.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  // ── Immediate stop (records current time as departure) ────
  async function handleStopNow(record: QueueData) {
    setStoppingId(record.id)
    try {
      const updated = await recordDeparture(record.id, new Date().toISOString())
      setRecords((prev) =>
        sortRecords(prev.map((r) => (r.id === updated.id ? updated : r))),
      )
      const mins = await getQueueDuration(updated.id)
      setDurations((prev) => ({ ...prev, [updated.id]: mins }))
      setToast(
        `⏹ Queue stopped for ${busStopLabel(updated.location)}${mins != null ? ` — ${mins} min wait` : ''}`,
      )
    } catch (err: unknown) {
      setToast(
        `⚠️ ${err instanceof Error ? err.message : 'Failed to stop queue.'}`,
      )
    } finally {
      setStoppingId(null)
    }
  }

  const unfinishedRecords = records.filter((r) => !r.timeOfDeparture)
  const displayName = user?.displayName || user?.email || 'Admin'

  return (
    <div className="admin-page">
      {/* NAVBAR */}
      <nav className="home-nav">
        <div className="nav-container">
          <div className="brand-section" onClick={() => onNavigate('/home')}>
            <span className="brand-logo">🚌 CGPS</span>
            <span className="network-badge">
              <span className="pulse-dot"></span>
              Admin Panel
            </span>
          </div>

          <div className="nav-links">
            <button className="nav-link" onClick={() => onNavigate('/home')}>
              Live Queues
            </button>
            <button className="nav-link active">Admin Queue Data</button>
          </div>

          <div className="nav-user-area">
            <div className="user-pill">
              <div className="user-avatar">
                {displayName.charAt(0).toUpperCase()}
              </div>
              <div className="user-details">
                <span className="user-name">{displayName}</span>
                <span className="user-role">Admin</span>
              </div>
            </div>
            <button
              className="nav-btn-outline"
              onClick={() => onNavigate('/home')}
            >
              ← Back to Home
            </button>
          </div>
        </div>
      </nav>

      {/* TOAST */}
      {toast && <div className="admin-toast">{toast}</div>}

      <main className="admin-main">
        {/* ── UNFINISHED QUEUES (SITS ON TOP OF QUEUE LENGTH) ── */}
        {unfinishedRecords.length > 0 && (
          <section className="admin-card unfinished-banner-card">
            <div className="admin-card-header" style={{ marginBottom: '16px' }}>
              <h2>
                <span className="unfinished-pulse-dot"></span>
                Active Queues Awaiting Departure ({unfinishedRecords.length})
              </h2>
              <p>
                Tap <strong>Stop Now</strong> as soon as the bus departs to
                record the departure time immediately.
              </p>
            </div>

            <div className="unfinished-grid">
              {unfinishedRecords.map((r) => {
                const isStopping = stoppingId === r.id
                return (
                  <div key={r.id} className="unfinished-item">
                    <div className="unfinished-item-top">
                      <span className="stop-badge">{busStopLabel(r.location)}</span>
                      <span className="pending-pill">⏳ Active</span>
                    </div>

                    <div className="unfinished-metrics">
                      <div>
                        <span className="unfinished-lbl">Queue Length</span>
                        <span className="unfinished-val">{r.queueLength} people</span>
                      </div>
                      <div>
                        <span className="unfinished-lbl">Arrived</span>
                        <span className="unfinished-time">{formatTime(r.timeOfArrival)}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="stop-now-btn"
                      onClick={() => handleStopNow(r)}
                      disabled={isStopping}
                    >
                      {isStopping ? 'Stopping...' : '⏹ Stop Now'}
                    </button>
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {/* ── CREATE RECORD CARD ─────────────────────────────── */}
        <section className="admin-card create-card">
          <div className="admin-card-header">
            <h2><span>📋</span> Log Queue Observation</h2>
            <p>Record the current queue state at a bus stop. Fill in the details below.</p>
          </div>

          <form className="admin-form" onSubmit={handleCreate} noValidate>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="bus-stop">Bus Stop</label>
                <select
                  id="bus-stop"
                  value={busStop}
                  onChange={(e) => setBusStop(e.target.value as BusStop)}
                >
                  {ALL_BUS_STOPS.map((bs) => (
                    <option key={bs} value={bs}>
                      {BUS_STOP_LABELS[bs]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="num-queue">Queue Length</label>
                <input
                  id="num-queue"
                  type="number"
                  min={0}
                  value={numOnQueue}
                  onChange={(e) => setNumOnQueue(parseInt(e.target.value) || 0)}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group full">
                <label htmlFor="arrival-time">
                  🕒 Time of Arrival
                  <span className="form-hint">Defaults to now — adjust if needed</span>
                </label>
                <input
                  id="arrival-time"
                  type="datetime-local"
                  value={arrivalTime}
                  onChange={(e) => setArrivalTime(e.target.value)}
                />
              </div>
            </div>

            <div className="departure-reminder">
              <span className="reminder-icon">⏰</span>
              <span>
                <strong>Remember:</strong> After logging a queue, tap{' '}
                <strong>Stop Now</strong> in the active queue section above when
                the bus departs.
              </span>
            </div>

            {formFeedback && (
              <div className={formFeedback.kind === 'err' ? 'admin-error' : 'admin-success'}>
                {formFeedback.text}
              </div>
            )}

            <button type="submit" className="admin-submit-btn" disabled={submitting}>
              {submitting ? 'Saving...' : '🚏 Log Queue Record'}
            </button>
          </form>
        </section>

        {/* ── RECORDS TABLE / MOBILE CARDS ───────────────────── */}
        <section className="admin-card records-card">
          <div className="admin-card-header">
            <h2><span>📊</span> Queue Records</h2>
            <button className="refresh-btn" onClick={loadRecords} disabled={loading}>
              {loading ? '↻ Loading...' : '↻ Refresh'}
            </button>
          </div>

          {records.length === 0 && !loading ? (
            <div className="empty-state">
              <span className="empty-icon">📭</span>
              <p>No queue records yet. Use the form above to log your first observation.</p>
            </div>
          ) : (
            <>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Bus Stop</th>
                      <th>Queue Length</th>
                      <th>Arrival Time</th>
                      <th>Departure Time</th>
                      <th>Wait Duration</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((r) => {
                      const isStopping = stoppingId === r.id
                      return (
                        <tr key={r.id} className={r.timeOfDeparture ? '' : 'row-pending'}>
                          <td>
                            <span className="stop-badge">{busStopLabel(r.location)}</span>
                          </td>
                          <td>
                            <span className="queue-count">{r.queueLength}</span> people
                          </td>
                          <td>{formatTime(r.timeOfArrival)}</td>
                          <td>
                            {r.timeOfDeparture ? (
                              formatTime(r.timeOfDeparture)
                            ) : (
                              <span className="pending-label">⏳ Pending</span>
                            )}
                          </td>
                          <td>
                            {r.timeOfDeparture && durations[r.id] != null ? (
                              <span className="duration-badge">{durations[r.id]} min</span>
                            ) : r.timeOfDeparture ? (
                              '—'
                            ) : (
                              <span className="waiting-text">Awaiting departure</span>
                            )}
                          </td>
                          <td>
                            {!r.timeOfDeparture ? (
                              <button
                                className="stop-now-btn table-stop-btn"
                                onClick={() => handleStopNow(r)}
                                disabled={isStopping}
                              >
                                {isStopping ? 'Stopping...' : '⏹ Stop Now'}
                              </button>
                            ) : (
                              <span className="done-badge">✓ Complete</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mobile-records-list">
                {records.map((r) => {
                  const isStopping = stoppingId === r.id
                  return (
                    <div
                      key={r.id}
                      className={`mobile-record-card ${r.timeOfDeparture ? '' : 'card-pending'}`}
                    >
                      <div className="mobile-record-top">
                        <span className="stop-badge">{busStopLabel(r.location)}</span>
                        {r.timeOfDeparture && durations[r.id] != null ? (
                          <span className="duration-badge">{durations[r.id]} min wait</span>
                        ) : !r.timeOfDeparture ? (
                          <span className="pending-label">⏳ Pending Departure</span>
                        ) : (
                          <span className="done-badge">✓ Complete</span>
                        )}
                      </div>

                      <div className="mobile-record-metrics">
                        <div className="mobile-metric">
                          <span className="mobile-metric-label">People in Queue</span>
                          <span className="mobile-metric-value">{r.queueLength}</span>
                        </div>
                        <div className="mobile-metric">
                          <span className="mobile-metric-label">Arrived</span>
                          <span className="mobile-metric-value">{formatTime(r.timeOfArrival)}</span>
                        </div>
                        <div className="mobile-metric">
                          <span className="mobile-metric-label">Departed</span>
                          <span className="mobile-metric-value">
                            {r.timeOfDeparture ? formatTime(r.timeOfDeparture) : 'Not recorded yet'}
                          </span>
                        </div>
                      </div>

                      {!r.timeOfDeparture && (
                        <button
                          className="stop-now-btn"
                          onClick={() => handleStopNow(r)}
                          disabled={isStopping}
                        >
                          {isStopping ? 'Stopping...' : '⏹ Stop Now'}
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </section>
      </main>

      <footer className="home-footer">
        <div>
          <strong>Campus GPS (CGPS)</strong> • Admin Queue Management
        </div>
        <div>
          <button
            onClick={() => onNavigate('/home')}
            style={{
              background: 'none',
              border: 'none',
              color: '#00d4ff',
              cursor: 'pointer',
              textDecoration: 'underline',
              padding: 0,
            }}
          >
            ← Back to Home
          </button>
        </div>
      </footer>
    </div>
  )
}
