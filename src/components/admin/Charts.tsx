import type { CSSProperties } from 'react'
import { DAY_NAMES, hourLabel } from '../../utils/dashboardStats'
import type { Average, Slot } from '../../utils/dashboardStats'

export interface Slice {
  name: string
  count: number
  color: string
}

const RADIUS = 40
const AROUND = 2 * Math.PI * RADIUS
const SPACE = 2

/** Parts of a whole. The legend carries every number, so nothing depends on colour alone. */
export function Donut({ slices, unit }: { slices: Slice[]; unit: string }) {
  const total = slices.reduce((sum, slice) => sum + slice.count, 0)
  const shown = slices.filter((slice) => slice.count > 0)
  const arcs = shown.map((slice, index) => ({
    ...slice,
    length: (slice.count / total) * AROUND,
    offset: (shown.slice(0, index).reduce((sum, before) => sum + before.count, 0) / total) * AROUND,
  }))
  return (
    <div className="donut">
      <svg viewBox="0 0 110 110" aria-hidden="true">
        {arcs.map(({ name, color, length, offset }) => (
          <circle
            key={name}
            cx={55}
            cy={55}
            r={RADIUS}
            style={{ stroke: color }}
            strokeDasharray={`${shown.length === 1 ? AROUND : Math.max(length - SPACE, 1)} ${AROUND}`}
            strokeDashoffset={-offset}
            transform="rotate(-90 55 55)"
          />
        ))}
        <text x={55} y={55} textAnchor="middle" className="donut-total">
          {total}
        </text>
        <text x={55} y={70} textAnchor="middle" className="chart-label">
          {unit}
        </text>
      </svg>
      <ul>
        {slices.map(({ name, count, color }) => (
          <li key={name} style={{ '--swatch': color } as CSSProperties}>
            {name}: {count} ({Math.round((100 * count) / total)}%)
          </li>
        ))}
      </ul>
    </div>
  )
}

export interface Bar {
  name: string
  value: number | null // null: nothing to show
  note: string
  color?: string
}

/** Horizontal bars, so that long names fit on a phone. */
export function Bars({ bars, format }: { bars: Bar[]; format: (value: number) => string }) {
  const max = Math.max(...bars.map((bar) => bar.value ?? 0), 0.001)
  return (
    <ul className="bars">
      {bars.map(({ name, value, note, color }) => (
        <li key={name}>
          <span className="bars-name">
            {name} <small>{note}</small>
          </span>
          <span className="bars-track">
            {value !== null && (
              <span className="bars-fill" style={{ width: `${(100 * value) / max}%`, background: color }} />
            )}
          </span>
          <span className="bars-value">{value === null ? '—' : format(value)}</span>
        </li>
      ))}
    </ul>
  )
}

interface HeatmapProps {
  days: number[]
  slots: Slot[]
  cell: (day: number, slot: Slot) => Average | null
}

export function Heatmap({ days, slots, cell }: HeatmapProps) {
  const rows = days.map((day) => ({ day, cells: slots.map((slot) => ({ slot, average: cell(day, slot) })) }))
  const max = Math.max(...rows.flatMap((row) => row.cells.map(({ average }) => average?.minutes ?? 0)), 1)
  return (
    <div className="table-scroll">
      <table className="heatmap">
        <thead>
          <tr>
            <td />
            {slots.map(({ start, end }) => (
              <th key={start} scope="col">
                {hourLabel(start)}–{hourLabel(end)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ day, cells }) => (
            <tr key={day}>
              <th scope="row">{DAY_NAMES[day]}</th>
              {cells.map(({ slot, average }) => (
                <td
                  key={slot.start}
                  className={average ? 'has-waits' : ''}
                  style={average ? ({ '--heat': `${Math.round(12 + (48 * average.minutes) / max)}%` } as CSSProperties) : undefined}
                  title={average ? `${average.waits} ${average.waits === 1 ? 'wait' : 'waits'}` : 'No waits recorded'}
                >
                  {average ? Math.round(average.minutes) : '·'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
