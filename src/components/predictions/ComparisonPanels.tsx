import type { ReactNode } from 'react'
import { BUS_STOP_LABELS } from '../../types/busStops'
import type { Accuracy, PredictionOverview, Score, Shown } from '../../types/predictions'
import { INTENSITY_INFO } from '../../types/queue'
import ErrorChart from './ErrorChart'

/** Rows in the list of latest checked waits. */
const LATEST = 50

const minutes = (value: number | null | undefined) => (value == null ? '—' : `${Math.round(value)} min`)
const error = (score: Score | null) => (score ? `${score.averageError.toFixed(1)} min` : '—')
const percent = (value: number | null | undefined) => (value == null ? '—' : `${Math.round(value)}%`)

/** "8 to 14 min (median)" */
function shownRange(shown: Shown | null): string {
  return shown ? `${shown.low} to ${shown.high} min (${shown.method.toLowerCase()})` : '—'
}

function basis(overview: PredictionOverview): string {
  return overview.source === 'LIVE'
    ? 'Based on predictions made live, before the wait was known.'
    : 'Based on past waits replayed in time order, until 10 live predictions have been checked.'
}

/** Both methods for this moment. */
export function NowPanel({ overview }: { overview: PredictionOverview }) {
  const closed = overview.now.every((stop) => !stop.busesRunning)
  return (
    <section className="panel">
      <div className="panel-header">
        <h2 className="section-title">Predictions right now</h2>
        {closed && (
          <p className="hint">No buses run at this hour, so passengers see no prediction. This is what each method would say.</p>
        )}
      </div>
      <div className="table-scroll">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Bus stop</th>
              <th>Crowd</th>
              <th>Median</th>
              <th>Model</th>
              <th>Shown to passengers</th>
            </tr>
          </thead>
          <tbody>
            {overview.now.map((stop) => (
              <tr key={stop.location}>
                <td>
                  <strong>{BUS_STOP_LABELS[stop.location]}</strong>
                </td>
                <td>{stop.crowd ? INTENSITY_INFO[stop.crowd].label : 'No recent reports'}</td>
                <td>{stop.medianMinutes === null ? `Too few waits (${stop.medianWaits})` : minutes(stop.medianMinutes)}</td>
                <td>{minutes(stop.modelMinutes)}</td>
                <td>{shownRange(stop.shown)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function MethodRows({ name, accuracy }: { name: string; accuracy: Accuracy }) {
  const { modelShared, median, model } = accuracy
  if (!model) {
    return (
      <tr>
        <td>{name}</td>
        <td colSpan={4}>No waits checked yet</td>
      </tr>
    )
  }
  const better = modelShared && median ? (modelShared.averageError < median.averageError ? 'model' : 'median') : null
  const rows: [string, Score | null, string, boolean][] = [
    [`${name}: shown to passengers`, accuracy.shown, percent(accuracy.shownCoverage), false],
    [`${name}: model`, modelShared ?? model, percent(accuracy.rangeCoverage), better === 'model'],
    [`${name}: median`, median, '—', better === 'median'],
  ]
  return rows.map(([label, score, coverage, wins]) => (
    <tr key={label}>
      <td>
        <strong>{label}</strong> {wins && <span className="badge status-boarded">Closer</span>}
      </td>
      <td>{score?.waits ?? 0}</td>
      <td>{error(score)}</td>
      <td>{percent(score?.withinFive)}</td>
      <td>{coverage}</td>
    </tr>
  ))
}

export function AccuracyPanel({ overview }: { overview: PredictionOverview }) {
  const groups = [...overview.stops, ...overview.periods]
  return (
    <section className="panel">
      <div className="panel-header">
        <h2 className="section-title">Model and median side by side</h2>
        <p className="hint">
          Live predictions were made when someone joined a queue. Replay predicts past waits afterwards, using
          today's settings. A stop shows its median until the model has been closer there on at least 10 waits. Passengers
          see a close range; the model's own range is much wider and should hold about 80% of waits.
        </p>
      </div>
      <div className="table-scroll">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Method</th>
              <th>Waits checked</th>
              <th>Average error</th>
              <th>Within 5 min</th>
              <th>Inside range</th>
            </tr>
          </thead>
          <tbody>
            <MethodRows name="Live" accuracy={overview.live} />
            <MethodRows name="Replay" accuracy={overview.replay} />
          </tbody>
        </table>
      </div>

      {overview.weeks.length > 0 && (
        <>
          <h3 className="sub-title">Average error by week</h3>
          <ErrorChart weeks={overview.weeks} />
          <p className="hint">Lower is better. {basis(overview)}</p>
        </>
      )}

      {groups.length > 0 && (
        <>
          <h3 className="sub-title">By bus stop and time</h3>
          <div className="table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Where or when</th>
                  <th>Waits</th>
                  <th>Error shown</th>
                  <th>Inside range</th>
                  <th>Model error</th>
                  <th>Median error</th>
                </tr>
              </thead>
              <tbody>
                {groups.map(({ name, accuracy }) => (
                  <tr key={name}>
                    <td>{name}</td>
                    <td>{accuracy.model?.waits ?? 0}</td>
                    <td>{error(accuracy.shown)}</td>
                    <td>{percent(accuracy.shownCoverage)}</td>
                    <td>{error(accuracy.model)}</td>
                    <td>{error(accuracy.median)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {overview.recent.length > 0 && (
        <details className="more">
          <summary>Latest checked waits</summary>
          <div className="table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Arrived</th>
                  <th>Bus stop</th>
                  <th>Real wait</th>
                  <th>Model</th>
                  <th>Median</th>
                  <th>Shown to passengers</th>
                </tr>
              </thead>
              <tbody>
                {overview.recent.slice(0, LATEST).map((wait) => (
                  <tr key={wait.arrivedAt + wait.location}>
                    <td>{new Date(wait.arrivedAt).toLocaleString()}</td>
                    <td>{BUS_STOP_LABELS[wait.location]}</td>
                    <td>
                      <strong>{minutes(wait.actual)}</strong>
                    </td>
                    <td>{minutes(wait.model)}</td>
                    <td>{minutes(wait.median)}</td>
                    <td>{shownRange(wait.shown)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  )
}

/** What was set, next to what real waits made of it. */
export function LearnedPanel({ overview, children }: { overview: PredictionOverview; children: ReactNode }) {
  const used = overview.effects
    .filter((effect) => effect.uses > 0 && !effect.key.startsWith('type:'))
    .sort((a, b) => b.uses - a.uses)
  return (
    <section className="panel">
      <div className="panel-header">
        <h2 className="section-title">What the model has learned</h2>
        <p className="hint">
          Trained {new Date(overview.training.trainedAt).toLocaleString()} on {overview.training.boarded} waits that
          ended with boarding and {overview.training.atLeast} that ended early.
        </p>
      </div>
      {children}
      {used.length > 0 && (
        <details className="more">
          <summary>Your settings next to what was learned</summary>
          <div className="table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Effect</th>
                  <th>You set</th>
                  <th>Learned</th>
                  <th>Waits</th>
                </tr>
              </thead>
              <tbody>
                {used.map((effect) => {
                  const show = (value: number) =>
                    effect.key.startsWith('base:') ? `${value.toFixed(1)} min` : `× ${value.toFixed(2)}`
                  return (
                    <tr key={effect.key}>
                      <td>{effect.label}</td>
                      <td>{show(effect.belief)}</td>
                      <td>{show(Math.exp(effect.mean))}</td>
                      <td>{effect.uses}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  )
}
