import type { Forecasts } from '../hooks/useForecasts'
import { BUS_STOP_LABELS } from '../types/busStops'
import type { BusStop } from '../types/busStops'
import { INTENSITY_INFO, MIN_FORECAST_SAMPLES } from '../types/queue'

interface StopCardProps {
  stop: BusStop
  forecasts: Forecasts
  signedIn: boolean
  /** The user is waiting here. */
  joined: boolean
  /** Left out when the user cannot start a queue now. */
  onPick?: () => void
}

/** The predicted wait, and what it is based on or why there is none. */
function describeWait(
  stop: BusStop,
  { status, stops, byStop }: Forecasts,
  signedIn: boolean,
): { wait: string | null; note: string } {
  if (!signedIn) return { wait: null, note: 'Sign in to see the predicted wait' }
  if (status === 'loading') return { wait: null, note: 'Loading prediction...' }
  if (status === 'ready' && !stops.includes(stop)) return { wait: null, note: 'Stop not set up yet' }

  const forecast = byStop[stop]
  if (!forecast) return { wait: null, note: 'Could not load, trying again' }

  const { estimatedWaitMinutes: minutes, sampleSize } = forecast
  if (minutes === null) {
    return {
      wait: 'No prediction yet',
      note: `${sampleSize} of ${MIN_FORECAST_SAMPLES} waits recorded`,
    }
  }
  return {
    wait: minutes < 1 ? '< 1 min' : `~${minutes} min`,
    note: `Based on ${sampleSize} past waits`,
  }
}

export default function StopCard({ stop, forecasts, signedIn, joined, onPick }: StopCardProps) {
  const { wait, note } = describeWait(stop, forecasts, signedIn)
  const forecast = forecasts.byStop[stop]
  const crowd = forecast?.queueIntensity ? INTENSITY_INFO[forecast.queueIntensity] : null
  const closed = forecast?.buses?.available === false ? forecast.buses.message : null
  const hasNumber = forecast != null && forecast.estimatedWaitMinutes !== null
  const notPlaced = forecasts.status === 'ready' && !forecasts.stops.includes(stop)

  return (
    <div className={`queue-card ${joined ? 'joined' : ''}`}>
      <div>
        <h3 className="stop-name">{BUS_STOP_LABELS[stop]}</h3>

        {closed ? (
          <p className="stop-closed">{closed}</p>
        ) : (
          <div className="stop-wait">
            <span className="stop-wait-label">Predicted wait</span>
            <span className={`stop-wait-value ${hasNumber ? '' : 'is-empty'}`}>{wait ?? '—'}</span>
            <span className="stop-wait-note">{note}</span>
            {forecast?.serviceStatus === 'ENDING' && forecast.buses && (
              <span className="stop-ending">{forecast.buses.message}</span>
            )}
          </div>
        )}

        {forecast && (
          <div className="stop-crowd">
            {crowd ? (
              <>
                <span className={`badge crowd-${crowd.level}`}>{crowd.label}</span>
                <span>{crowd.people}</span>
              </>
            ) : (
              <span>No recent reports</span>
            )}
          </div>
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
