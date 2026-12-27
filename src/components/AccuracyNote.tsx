import { MIN_CHECKED_WAITS } from '../types/predictions'
import type { PublicAccuracy } from '../types/predictions'

/** A smaller change than this between older and newer estimates is not worth claiming. */
const NOTABLE_MINUTES = 0.5

function statement(a: PublicAccuracy): string {
  if (a.status === 'LEARNING' || a.averageErrorMinutes === null) {
    return `Still learning: ${a.checkedWaits} of the first ${MIN_CHECKED_WAITS} waits checked. Treat the estimates as a rough guide.`
  }
  return `Off by about ${a.averageErrorMinutes.toFixed(1)} minutes on average. ${a.withinFivePercent}% of estimates were within 5 minutes, checked against ${a.checkedWaits} real waits.`
}

function improvement(a: PublicAccuracy): string | null {
  const { earlierErrorMinutes: earlier, recentErrorMinutes: recent } = a
  if (earlier === null || recent === null || earlier - recent < NOTABLE_MINUTES) return null
  return `As more waits came in, the average error went from ${earlier.toFixed(1)} to ${recent.toFixed(1)} minutes.`
}

/** How accurate the estimates are now, and what recording a wait does for them. */
export default function AccuracyNote({ accuracy }: { accuracy: PublicAccuracy }) {
  const better = improvement(accuracy)
  const missing = accuracy.nextMilestone - accuracy.recordedWaits

  return (
    <section className="panel accuracy-note" aria-labelledby="accuracy-title">
      <h2 className="section-title" id="accuracy-title">
        How accurate are these estimates?
      </h2>
      <p>{statement(accuracy)}</p>
      <p className="hint">
        The accuracy on each stop is how often the real wait fell inside the range shown. The ranges are kept close, so
        a wait can end a few minutes outside one.
      </p>
      {better && <p>{better}</p>}
      <div className="accuracy-progress">
        <progress
          max={accuracy.nextMilestone}
          value={accuracy.recordedWaits}
          aria-label="Waits recorded"
        />
        <span className="hint">
          {accuracy.recordedWaits} waits recorded, {missing} to go until {accuracy.nextMilestone}
        </span>
      </div>
      <p className="hint">
        Every wait you record teaches the app how long the queue really took at that stop and time.
        Keep the app open until you board, so it can measure the whole wait.
      </p>
    </section>
  )
}
