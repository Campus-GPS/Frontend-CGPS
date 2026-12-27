import { DAY_NAMES, hourLabel } from '../../utils/dashboardStats'
import type { Dates, Filters, Weekdays } from '../../utils/dashboardStats'

interface DashboardFiltersProps {
  filters: Filters
  onChange: (filters: Filters) => void
  onReset: () => void
}

const hours = (from: number, until: number) => Array.from({ length: until - from + 1 }, (_, i) => from + i)

/** Which records the charts count, by day and by time of arrival. */
export default function DashboardFilters({ filters, onChange, onReset }: DashboardFiltersProps) {
  const change = (part: Partial<Filters>) => onChange({ ...filters, ...part })
  const { dates, date, weekdays, from, until, gap } = filters

  return (
    <div className="dashboard-filters">
      <label className="field">
        <span className="field-label">Dates</span>
        <select className="control" value={dates} onChange={(e) => change({ dates: e.target.value as Dates })}>
          <option value="all">All dates</option>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="one">One date</option>
        </select>
      </label>

      {dates === 'one' ? (
        <label className="field">
          <span className="field-label">Date</span>
          <input
            className="control"
            type="date"
            value={date}
            onChange={(e) => e.target.value && change({ date: e.target.value })}
          />
        </label>
      ) : (
        <label className="field">
          <span className="field-label">Day</span>
          <select
            className="control"
            value={weekdays}
            onChange={(e) => change({ weekdays: e.target.value as Weekdays })}
          >
            <option value="every">Every day</option>
            <option value="weekdays">Monday to Friday</option>
            <option value="weekend">Weekend</option>
            {DAY_NAMES.map((name, day) => (
              <option key={name} value={day}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="field">
        <span className="field-label">From</span>
        <select
          className="control"
          value={from}
          onChange={(e) => {
            const next = Number(e.target.value)
            change({ from: next, until: Math.max(until, next + 1) })
          }}
        >
          {hours(0, 23).map((hour) => (
            <option key={hour} value={hour}>
              {hourLabel(hour)}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span className="field-label">Until</span>
        <select className="control" value={until} onChange={(e) => change({ until: Number(e.target.value) })}>
          {hours(from + 1, 24).map((hour) => (
            <option key={hour} value={hour}>
              {hour === 24 ? 'Midnight' : hourLabel(hour)}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span className="field-label">Time gap</span>
        <select className="control" value={gap} onChange={(e) => change({ gap: Number(e.target.value) })}>
          {[1, 2, 3, 4].map((size) => (
            <option key={size} value={size}>
              {size === 1 ? '1 hour' : `${size} hours`}
            </option>
          ))}
        </select>
      </label>

      <button type="button" className="btn" onClick={onReset}>
        Reset
      </button>
    </div>
  )
}
