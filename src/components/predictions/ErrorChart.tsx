import type { PredictionOverview } from '../../types/predictions'

const WIDTH = 640
const HEIGHT = 220
const LEFT = 34
const RIGHT = 12
const TOP = 12
const BOTTOM = 28
const MAX_WEEKS = 16

const day = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/** Average error of both methods over the weeks. */
export default function ErrorChart({ weeks: all }: { weeks: PredictionOverview['weeks'] }) {
  const weeks = all.slice(-MAX_WEEKS)
  const errors = weeks.flatMap(({ accuracy }) => [
    accuracy.model?.averageError ?? 0,
    accuracy.median?.averageError ?? 0,
  ])
  const step = Math.max(1, Math.ceil(Math.max(...errors) / 4))
  const labelEvery = Math.ceil(weeks.length / 6)

  const x = (index: number) => LEFT + ((WIDTH - LEFT - RIGHT) * (index + 0.5)) / weeks.length
  const y = (value: number) => HEIGHT - BOTTOM - ((HEIGHT - TOP - BOTTOM) * value) / (step * 4)

  const series = (['model', 'median'] as const).map((method) => ({
    method,
    points: weeks.flatMap(({ start, accuracy }, index) => {
      const score = accuracy[method]
      return score ? [{ start, x: x(index), y: y(score.averageError), score }] : []
    }),
  }))

  return (
    <figure className="error-chart">
      <figcaption className="chart-legend">
        <span className="legend-model">Model</span>
        <span className="legend-median">Median</span>
      </figcaption>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Average error in minutes of model and median by week">
        {[0, 1, 2, 3, 4].map((line) => (
          <g key={line}>
            <line className="chart-grid" x1={LEFT} x2={WIDTH - RIGHT} y1={y(line * step)} y2={y(line * step)} />
            <text className="chart-label" x={LEFT - 8} y={y(line * step) + 4} textAnchor="end">
              {line * step}
            </text>
          </g>
        ))}
        {weeks.map(
          ({ start }, index) =>
            index % labelEvery === 0 && (
              <text key={start} className="chart-label" x={x(index)} y={HEIGHT - 8} textAnchor="middle">
                {day(start)}
              </text>
            ),
        )}
        {series.map(({ method, points }) => (
          <g key={method} className={`chart-${method}`}>
            <polyline points={points.map((p) => `${p.x},${p.y}`).join(' ')} />
            {points.map((p) => (
              <circle key={p.start} cx={p.x} cy={p.y} r={4}>
                <title>
                  {`Week of ${day(p.start)}, ${method}: off by ${p.score.averageError.toFixed(1)} min (${p.score.waits} waits)`}
                </title>
              </circle>
            ))}
          </g>
        ))}
      </svg>
    </figure>
  )
}
