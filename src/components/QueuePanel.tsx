import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { Forecasts } from '../hooks/useForecasts'
import type { QueueController } from '../hooks/useQueue'
import { ALL_BUS_STOPS, BUS_STOP_LABELS } from '../types/busStops'
import type { BusStop } from '../types/busStops'
import { INTENSITIES, INTENSITY_INFO } from '../types/queue'
import type { Intensity, QueueRecord } from '../types/queue'
import { formatElapsed, formatMinutes, waitedMinutes } from '../utils/queueFormat'

interface QueuePanelProps {
  queue: QueueController
  forecasts: Forecasts
  selectedStop: BusStop
  onSelectStop: (stop: BusStop) => void
}

/** The passenger's own queue: the start form, the waiting screen, then the result. */
export default function QueuePanel({
  queue,
  forecasts,
  selectedStop,
  onSelectStop,
}: QueuePanelProps) {
  const { view } = queue

  return (
    <section id="my-queue" className="panel">
      {view.kind === 'checking' && <p className="hint">Checking your queue...</p>}
      {view.kind === 'form' && (
        <StartForm queue={queue} selectedStop={selectedStop} onSelectStop={onSelectStop} />
      )}
      {view.kind === 'waiting' && <Waiting queue={queue} view={view} forecasts={forecasts} />}
      {view.kind === 'saved' && <Saved record={view.record} />}
      {view.kind === 'closed' && <Result record={view.record} onDone={queue.dismiss} />}
      {queue.error && (
        <p className="message message-error" role="alert">
          {queue.error}
        </p>
      )}
    </section>
  )
}

function StartForm({
  queue,
  selectedStop,
  onSelectStop,
}: Omit<QueuePanelProps, 'forecasts'>) {
  const [intensity, setIntensity] = useState<Intensity | null>(null)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (intensity) queue.start(selectedStop, intensity)
  }

  return (
    <form onSubmit={handleSubmit}>
      <h2 className="section-title">Waiting for a bus?</h2>
      <p className="hint">
        Start when you reach the stop. It ends by itself when your location shows you boarded, or
        when you tap that you did. Every wait gives everyone better wait times.
      </p>

      <label className="queue-label" htmlFor="queue-stop">
        Your bus stop
      </label>
      <select
        id="queue-stop"
        className="control queue-select"
        value={selectedStop}
        onChange={(e) => onSelectStop(e.target.value as BusStop)}
        disabled={queue.busy}
      >
        {ALL_BUS_STOPS.map((stop) => (
          <option key={stop} value={stop}>
            {BUS_STOP_LABELS[stop]}
          </option>
        ))}
      </select>

      <fieldset className="intensity-options" disabled={queue.busy}>
        <legend className="queue-label">How busy does it look?</legend>
        {INTENSITIES.map((value) => (
          <label
            key={value}
            className={`intensity-option ${intensity === value ? 'selected' : ''}`}
          >
            <input
              type="radio"
              name="intensity"
              value={value}
              checked={intensity === value}
              onChange={() => setIntensity(value)}
            />
            <strong>{INTENSITY_INFO[value].label}</strong>
            <span>{INTENSITY_INFO[value].people}</span>
          </label>
        ))}
      </fieldset>

      <button type="submit" className="btn btn-primary" disabled={queue.busy || !intensity}>
        {queue.busy ? 'Getting your location...' : 'Start queue'}
      </button>
    </form>
  )
}

type WaitingView = Extract<QueueController['view'], { kind: 'waiting' }>

/** The newest answer: the forecast keeps it right after a reload and when service starts or ends. */
function currentBuses({ record, started }: WaitingView, { byStop, requestedAt }: Forecasts) {
  const forecast = byStop[record.location]
  if (started && (!forecast || started.at > requestedAt)) return started.buses
  return forecast?.buses
}

function Waiting({
  queue,
  view,
  forecasts,
}: {
  queue: QueueController
  view: WaitingView
  forecasts: Forecasts
}) {
  const buses = currentBuses(view, forecasts)
  const { record, rerouted, gps, offline } = view
  const stopLabel = BUS_STOP_LABELS[record.location]
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <>
      <div className="queue-waiting">
        <div>
          <h2 className="section-title">You're in the queue at {stopLabel}</h2>
          <p className="hint">Keep this app open on screen. It stops by itself when you ride away, or tap below.</p>
        </div>
        <div className="queue-timer" role="timer">
          {formatElapsed(now - Date.parse(record.timeOfArrival))}
        </div>
        <div className="queue-stop">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => queue.stop('BOARDED')}
            disabled={queue.busy}
          >
            I've boarded
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => queue.stop('LEFT')}
            disabled={queue.busy}
          >
            Leave the queue
          </button>
        </div>
      </div>

      {offline && (
        <p className="message" role="status">
          You're offline. Your location is saved on this phone and sent when you're back online.
        </p>
      )}
      {buses?.available === false && (
        <p className="message message-warning" role="status">
          {buses.message}
        </p>
      )}
      {rerouted && (
        <p className="message" role="status">
          You are at {stopLabel}, so we recorded you there.
        </p>
      )}
      {gps === 'searching' && (
        <p className="message" role="status">
          Looking for GPS...
        </p>
      )}
      {gps === 'denied' && (
        <p className="message message-error" role="alert">
          Allow location access in your browser to stay in the queue.{' '}
          <button
            type="button"
            className="link-btn"
            onClick={queue.retryGps}
            disabled={queue.busy}
          >
            Try again
          </button>
        </p>
      )}
    </>
  )
}

function resultMessage(record: QueueRecord | null): string {
  switch (record?.status) {
    case 'BOARDED': {
      const waited = waitedMinutes(record)
      return waited === null
        ? "You've boarded"
        : `You've boarded. You waited ${formatMinutes(waited)}`
    }
    case 'LEFT':
      return 'You left the queue'
    case 'SIGNAL_LOST':
      return 'We lost your location, so this wait was not counted'
    default:
      return 'Your queue has ended'
  }
}

/** Stopped without internet. The next queue can start once this one has been sent. */
function Saved({ record }: { record: QueueRecord }) {
  return (
    <div role="status">
      <h2 className="section-title">{resultMessage(record)}</h2>
      <p className="hint">
        {BUS_STOP_LABELS[record.location]}. Saved on this phone, and sent when you're back online.
      </p>
    </div>
  )
}

function Result({ record, onDone }: { record: QueueRecord | null; onDone: () => void }) {
  return (
    <div className="queue-waiting">
      <div role="status">
        <h2 className="section-title">{resultMessage(record)}</h2>
        {record && <p className="hint">{BUS_STOP_LABELS[record.location]}</p>}
      </div>
      <button type="button" className="btn" onClick={onDone}>
        Done
      </button>
    </div>
  )
}
