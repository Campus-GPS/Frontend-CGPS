import type { Forecasts } from '../hooks/useForecasts'
import { BUS_STOP_LABELS } from '../types/busStops'
import type { BusStop } from '../types/busStops'
import type { StopAccuracy } from '../types/predictions'
import { formatRange } from '../utils/queueFormat'
import CrowdBar from './CrowdBar'

interface StopCardProps {
  stop: BusStop
  forecasts: Forecasts
  /** Missing while loading, and when it could not load. */
  accuracy?: StopAccuracy
  /** The user is waiting here. */
  joined: boolean
  /** Left out when the user cannot start a queue now. */
  onPick?: () => void
}

/** The predicted wait, or why there is none. */
function describeWait(stop: BusStop, { status, stops, byStop }: Forecasts): { text: string; known: boolean } {
  if (status === 'loading') return { text: 'Loading...', known: false }
  if (status === 'ready' && !stops.includes(stop)) return { text: 'Stop not set up yet', known: false }

  const forecast = byStop[stop]
  if (!forecast) return { text: 'Could not load, trying again', known: false }

  const { estimatedWaitMinutes: minutes, range } = forecast
  if (minutes === null) return { text: 'No prediction yet', known: false }
  if (range) return { text: formatRange(range), known: true }
  return { text: minutes < 1 ? '< 1 min' : `~${minutes} min`, known: true }
}

export default function StopCard({ stop, forecasts, accuracy, joined, onPick }: StopCardProps) {
  const wait = describeWait(stop, forecasts)
  const forecast = forecasts.byStop[stop]
  const closed = forecast?.buses?.available === false ? forecast.buses.message : null
  const notPlaced = forecasts.status === 'ready' && !forecasts.stops.includes(stop)

  return (
    <div className={`queue-card ${joined ? 'joined' : ''}`}>
      <div>
        <h3 className="stop-name">{BUS_STOP_LABELS[stop]}</h3>

        {closed ? (
          <p className="stop-closed">{closed}</p>
        ) : (
          <div className="stop-wait">
            {wait.known && <span className="stop-wait-label">Usually about</span>}
            <span className={`stop-wait-value ${wait.known ? '' : 'is-empty'}`}>{wait.text}</span>
            {forecast?.serviceStatus === 'ENDING' && forecast.buses && (
              <span className="stop-ending">{forecast.buses.message}</span>
            )}
          </div>
        )}

        {forecast && !closed && <CrowdBar crowd={forecast.queueIntensity} usual={forecast.usualCrowd} />}

        {accuracy && (
          <p className="stop-accuracy">
            <span>Prediction accuracy</span>
            <strong>{accuracy.insideRangePercent === null ? 'Still learning' : `${accuracy.insideRangePercent}%`}</strong>
          </p>
        )}
      </div>

      {joined ? (
        <span className="done-note">You are waiting here</span>
      ) : (
        onPick &&
        !notPlaced && (
          <button type="button" className="btn" onClick={onPick}>
            I'm at this stop
          </button>
        )
      )}
    </div>
  )
}
