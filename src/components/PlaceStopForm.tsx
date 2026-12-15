import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { getStops, placeStop } from '../services/queueService'
import { ALL_BUS_STOPS, BUS_STOP_LABELS } from '../types/busStops'
import type { BusStop } from '../types/busStops'
import type { Stop } from '../types/queue'
import { isPermissionDenied, readPosition } from '../utils/gps'

const EMPTY = { latitude: '', longitude: '', radiusMeter: '30' }

function toFields(stop: Stop | undefined) {
  if (!stop) return EMPTY
  return {
    latitude: String(stop.latitude),
    longitude: String(stop.longitude),
    radiusMeter: String(stop.radiusMeter),
  }
}

/** A number within the limits, or null. An empty input is not 0. */
function parse(value: string, min: number, max: number): number | null {
  const number = value.trim() === '' ? NaN : Number(value)
  return number >= min && number <= max ? number : null
}

/** Sets where a bus stop is. Passengers can only start a queue at stops that have been placed. */
export default function PlaceStopForm({ onPlaced }: { onPlaced: (stop: BusStop) => void }) {
  const [stops, setStops] = useState<Stop[] | null>(null) // null: not loaded
  const [name, setName] = useState<BusStop>(ALL_BUS_STOPS[0])
  const [edited, setEdited] = useState<typeof EMPTY | null>(null) // null: showing what is saved
  const [busy, setBusy] = useState<'locating' | 'saving' | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    getStops()
      .then((list) => {
        if (!cancelled) setStops(list)
      })
      .catch(() => {
        if (!cancelled) setError('Could not load the current bus stop positions.')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const saved = stops?.find((stop) => stop.name === name)
  const fields = edited ?? toFields(saved)

  function change(field: keyof typeof EMPTY, value: string) {
    setEdited({ ...fields, [field]: value })
  }

  async function handleLocate() {
    setError(null)
    setBusy('locating')
    try {
      const { latitude, longitude } = await readPosition()
      setEdited({ ...fields, latitude: String(latitude), longitude: String(longitude) })
    } catch (err) {
      setError(
        isPermissionDenied(err)
          ? 'Allow location access in your browser to use your position.'
          : 'Could not get your location. Please try again.',
      )
    } finally {
      setBusy(null)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const latitude = parse(fields.latitude, -90, 90)
    const longitude = parse(fields.longitude, -180, 180)
    const radiusMeter = parse(fields.radiusMeter, 5, 1000)
    if (latitude === null) return setError('Latitude must be between -90 and 90.')
    if (longitude === null) return setError('Longitude must be between -180 and 180.')
    if (radiusMeter === null) return setError('Radius must be between 5 and 1000 meters.')

    setError(null)
    setBusy('saving')
    try {
      const stop = await placeStop(name, { latitude, longitude, radiusMeter })
      setStops((prev) => [...(prev ?? []).filter((s) => s.name !== stop.name), stop])
      setEdited(null)
      onPlaced(stop.name)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the bus stop.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <h2 className="section-title">Bus stop positions</h2>
        <p className="hint">
          {stops && !saved
            ? 'This stop has no position yet. Passengers cannot queue there until you save one.'
            : 'Set where this stop is, and how far around it counts as being in the queue.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <fieldset className="place-fields" disabled={busy !== null}>
          <div className="field-grid">
            <div className="field">
              <label className="field-label" htmlFor="place-stop">Bus stop</label>
              <select
                className="control"
                id="place-stop"
                value={name}
                onChange={(e) => {
                  setName(e.target.value as BusStop)
                  setEdited(null)
                  setError(null)
                }}
              >
                {ALL_BUS_STOPS.map((stop) => (
                  <option key={stop} value={stop}>
                    {BUS_STOP_LABELS[stop]}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="place-radius">
                Radius <span className="field-hint">5 to 1000 meters</span>
              </label>
              <input
                className="control"
                id="place-radius"
                type="number"
                step="any"
                value={fields.radiusMeter}
                onChange={(e) => change('radiusMeter', e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="place-latitude">Latitude</label>
              <input
                className="control"
                id="place-latitude"
                type="number"
                step="any"
                value={fields.latitude}
                onChange={(e) => change('latitude', e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="place-longitude">Longitude</label>
              <input
                className="control"
                id="place-longitude"
                type="number"
                step="any"
                value={fields.longitude}
                onChange={(e) => change('longitude', e.target.value)}
              />
            </div>
          </div>

          {error && (
            <div className="message message-error" role="alert">
              {error}
            </div>
          )}

          <div className="form-actions">
            <button type="submit" className="btn btn-primary">
              {busy === 'saving' ? 'Saving...' : 'Save position'}
            </button>
            <button type="button" className="btn" onClick={handleLocate}>
              {busy === 'locating' ? 'Getting your location...' : 'Use my current location'}
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  )
}
