import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { saveSettings } from '../../services/predictionService'
import { ALL_BUS_STOPS, BUS_STOP_LABELS } from '../../types/busStops'
import type { BusStop } from '../../types/busStops'
import { DAYS } from '../../types/predictions'
import type {
  Belief,
  Confidence,
  CrowdRange,
  Day,
  Period,
  PredictionSettings,
  SettingsView,
  StopType,
} from '../../types/predictions'
import { INTENSITIES, INTENSITY_INFO } from '../../types/queue'
import type { Intensity } from '../../types/queue'

const CONFIDENCE_LABELS: Record<Confidence, string> = {
  SURE: 'Sure',
  FAIRLY_SURE: 'Fairly sure',
  GUESS: 'Just a guess',
}

const TYPE_LABELS: Record<StopType, string> = {
  BUSY: 'Busy: many people',
  FEW_BUSES: 'Few buses',
}

const dayLabel = (day: Day) => day.charAt(0) + day.slice(1).toLowerCase()

/** Replaces one item of a list. */
const replaced = <T,>(list: T[], index: number, change: Partial<NoInfer<T>>): T[] =>
  list.map((item, i) => (i === index ? { ...item, ...change } : item))

const without = <T,>(list: T[], index: number): T[] => list.filter((_, i) => i !== index)

/** An emptied number field is NaN, which JSON cannot carry. */
const hasEmptyNumber = (value: unknown): boolean =>
  typeof value === 'number'
    ? Number.isNaN(value)
    : typeof value === 'object' && value !== null && Object.values(value).some(hasEmptyNumber)

// ── Fields ─────────────────────────────────────────────────────────────────

function NumberInput(props: {
  label: string
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
}) {
  const { label, value, onChange, min, max, step = 0.05 } = props
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input
        className="control"
        type="number"
        min={min}
        max={max}
        step={step}
        value={Number.isNaN(value) ? '' : value}
        onChange={(e) => onChange(e.target.valueAsNumber)}
      />
    </label>
  )
}

function Select<T extends string>(props: {
  label: string
  value: T
  options: readonly T[]
  names: Record<T, string> | ((option: T) => string)
  onChange: (value: T) => void
}) {
  const { label, value, options, names, onChange } = props
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <select className="control" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((option) => (
          <option key={option} value={option}>
            {typeof names === 'function' ? names(option) : names[option]}
          </option>
        ))}
      </select>
    </label>
  )
}

function TextInput(props: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: 'text' | 'date' | 'time' | 'email'
  placeholder?: string
}) {
  const { label, value, onChange, type = 'text', placeholder } = props
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input
        className="control"
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}

const ConfidenceSelect = (props: { value: Confidence; onChange: (value: Confidence) => void }) => (
  <Select
    label="How sure are you?"
    options={Object.keys(CONFIDENCE_LABELS) as Confidence[]}
    names={CONFIDENCE_LABELS}
    {...props}
  />
)

function BeliefFields(props: { label: string; value: Belief; onChange: (change: Partial<Belief>) => void }) {
  return (
    <>
      <NumberInput
        label={props.label}
        min={0.1}
        max={10}
        value={props.value.multiplier}
        onChange={(multiplier) => props.onChange({ multiplier })}
      />
      <ConfidenceSelect value={props.value.confidence} onChange={(confidence) => props.onChange({ confidence })} />
    </>
  )
}

const crowdLabel = (crowd: Intensity) => INTENSITY_INFO[crowd].label

function CrowdRangeFields({ value, onChange }: { value: CrowdRange; onChange: (value: CrowdRange) => void }) {
  return (
    <>
      <Select
        label="Usual crowd at least"
        value={value.lowest}
        options={INTENSITIES}
        names={crowdLabel}
        onChange={(lowest) => onChange({ ...value, lowest })}
      />
      <Select
        label="And at most"
        value={value.highest}
        options={INTENSITIES}
        names={crowdLabel}
        onChange={(highest) => onChange({ ...value, highest })}
      />
    </>
  )
}

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <details className="settings-section">
      <summary>{title}</summary>
      <p className="hint">{hint}</p>
      <div className="settings-body">{children}</div>
    </details>
  )
}

const RemoveButton = ({ what, onClick }: { what: string; onClick: () => void }) => (
  <button type="button" className="btn settings-remove" aria-label={`Remove ${what}`} onClick={onClick}>
    Remove
  </button>
)

/** Today on campus, "2026-12-27". */
const campusToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' })

const stopName = (stop: BusStop) => BUS_STOP_LABELS[stop]

// ── One time period ────────────────────────────────────────────────────────

function PeriodEditor(props: { period: Period; onChange: (change: Partial<Period>) => void; onRemove: () => void }) {
  const { period, onChange, onRemove } = props
  const unused = ALL_BUS_STOPS.filter((stop) => !period.effects.some((effect) => effect.stop === stop))

  function toggleDay(day: Day) {
    onChange({
      days: DAYS.filter((d) => (d === day ? !period.days.includes(d) : period.days.includes(d))),
    })
  }

  return (
    <fieldset className="settings-item">
      <legend>{period.name || 'New time period'}</legend>
      <div className="settings-row">
        <TextInput label="Name" value={period.name} onChange={(name) => onChange({ name })} />
        <TextInput label="From" type="time" value={period.start.slice(0, 5)} onChange={(start) => onChange({ start })} />
        <TextInput label="Until" type="time" value={period.end.slice(0, 5)} onChange={(end) => onChange({ end })} />
      </div>
      <div className="day-picker" role="group" aria-label="Days">
        {DAYS.map((day) => (
          <label key={day}>
            <input type="checkbox" checked={period.days.includes(day)} onChange={() => toggleDay(day)} />
            {dayLabel(day).slice(0, 3)}
          </label>
        ))}
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={period.lectureDaysOnly}
          onChange={(e) => onChange({ lectureDaysOnly: e.target.checked })}
        />
        Only on lecture days, not on holidays or after lectures end
      </label>
      {period.effects.map((effect, index) => (
        <div className="settings-row" key={effect.stop}>
          <Select
            label="Bus stop"
            value={effect.stop}
            options={[effect.stop, ...unused]}
            names={stopName}
            onChange={(stop) => onChange({ effects: replaced(period.effects, index, { stop }) })}
          />
          <BeliefFields
            label="Wait is multiplied by"
            value={effect}
            onChange={(change) => onChange({ effects: replaced(period.effects, index, change) })}
          />
          <RemoveButton
            what={`${stopName(effect.stop)} from ${period.name}`}
            onClick={() => onChange({ effects: without(period.effects, index) })}
          />
        </div>
      ))}
      <div className="form-actions">
        {unused.length > 0 && (
          <button
            type="button"
            className="btn"
            onClick={() =>
              onChange({ effects: [...period.effects, { stop: unused[0], multiplier: 1, confidence: 'GUESS' }] })
            }
          >
            Add a bus stop
          </button>
        )}
        <button type="button" className="btn" onClick={onRemove}>
          Remove this period
        </button>
      </div>
    </fieldset>
  )
}

// ── The form ───────────────────────────────────────────────────────────────

interface SettingsFormProps {
  /** Loaded from the server. The parent gives this form a new key when it changes. */
  saved: SettingsView
  onSaved: (view: SettingsView) => void
}

export default function SettingsForm({ saved, onSaved }: SettingsFormProps) {
  const [draft, setDraft] = useState<PredictionSettings>(saved.settings)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const changed = draft !== saved.settings
  const today = campusToday()

  const change = (part: Partial<PredictionSettings>) => setDraft((prev) => ({ ...prev, ...part }))
  const { report } = draft
  const changeReport = (part: Partial<typeof report>) => change({ report: { ...report, ...part } })

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (hasEmptyNumber(draft)) return setError('Fill in every number.')
    setError(null)
    setSaving(true)
    try {
      onSaved(await saveSettings(saved.version, draft))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the settings.')
      setSaving(false)
    }
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <h2 className="section-title">Settings</h2>
        <p className="hint">
          These are starting beliefs. The model moves away from them as real waits come in: slowly where you are sure,
          quickly where you are guessing. Saving trains it again.{' '}
          {saved.savedAt
            ? `Last saved ${new Date(saved.savedAt).toLocaleString()}.`
            : 'Nobody has changed the built-in guesses yet.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <fieldset className="place-fields" disabled={saving}>
          <Section
            title="Breaks and holidays"
            hint="Campus is quiet at every stop: the crowd stays within the two levels below, waits are shorter, and lecture-day rush hours do not count. The app corrects this when enough people report during breaks."
          >
            {draft.holidays.map((holiday, index) => {
              const update = (part: Partial<typeof holiday>) => change({ holidays: replaced(draft.holidays, index, part) })
              const now = holiday.start !== '' && holiday.start <= today && today <= holiday.end
              return (
                <fieldset className="settings-item" key={index}>
                  <legend>
                    {holiday.name || 'New break'} {now && <span className="badge status-boarded">Today</span>}
                  </legend>
                  <div className="settings-row">
                    <TextInput label="Name" value={holiday.name} onChange={(name) => update({ name })} />
                    <TextInput label="First day" type="date" value={holiday.start} onChange={(start) => update({ start })} />
                    <TextInput label="Last day of the break" type="date" value={holiday.end} onChange={(end) => update({ end })} />
                    <RemoveButton what={holiday.name} onClick={() => change({ holidays: without(draft.holidays, index) })} />
                  </div>
                </fieldset>
              )
            })}
            <button
              type="button"
              className="btn"
              onClick={() => change({ holidays: [...draft.holidays, { name: '', start: today, end: '' }] })}
            >
              Add a break or holiday
            </button>
            <div className="settings-row">
              <CrowdRangeFields value={draft.breakCrowd} onChange={(breakCrowd) => change({ breakCrowd })} />
              <BeliefFields
                label="Wait is multiplied by"
                value={draft.holiday}
                onChange={(part) => change({ holiday: { ...draft.holiday, ...part } })}
              />
            </div>
          </Section>

          <Section
            title="Events"
            hint="Matriculation, convocation, a concert: at the stops you tick, the crowd stays within the two levels below and waits are longer, even during a break. Other stops carry on as usual. The app corrects this when enough people report during events."
          >
            {draft.events.map((event, index) => {
              const update = (part: Partial<typeof event>) => change({ events: replaced(draft.events, index, part) })
              const now = event.start !== '' && event.start <= today && today <= event.end
              return (
                <fieldset className="settings-item" key={index}>
                  <legend>
                    {event.name || 'New event'} {now && <span className="badge status-boarded">Today</span>}
                  </legend>
                  <div className="settings-row">
                    <TextInput label="Name" value={event.name} onChange={(name) => update({ name })} />
                    <TextInput label="First day" type="date" value={event.start} onChange={(start) => update({ start })} />
                    <TextInput label="Last day of the event" type="date" value={event.end} onChange={(end) => update({ end })} />
                    <TextInput label="From" type="time" value={event.from.slice(0, 5)} onChange={(from) => update({ from })} />
                    <TextInput label="Until" type="time" value={event.until.slice(0, 5)} onChange={(until) => update({ until })} />
                    <RemoveButton what={event.name} onClick={() => change({ events: without(draft.events, index) })} />
                  </div>
                  <div className="day-picker" role="group" aria-label="Bus stops it affects">
                    {ALL_BUS_STOPS.map((stop) => (
                      <label key={stop}>
                        <input
                          type="checkbox"
                          checked={event.stops.includes(stop)}
                          onChange={() =>
                            update({
                              stops: ALL_BUS_STOPS.filter((s) => (s === stop ? !event.stops.includes(s) : event.stops.includes(s))),
                            })
                          }
                        />
                        {stopName(stop)}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )
            })}
            <button
              type="button"
              className="btn"
              onClick={() =>
                change({
                  events: [
                    ...draft.events,
                    { name: '', start: today, end: today, from: '06:00', until: '22:00', stops: ['campus-gate', 'sub-bus-stop'] },
                  ],
                })
              }
            >
              Add an event
            </button>
            <div className="settings-row">
              <CrowdRangeFields value={draft.eventCrowd} onChange={(eventCrowd) => change({ eventCrowd })} />
              <BeliefFields
                label="Wait is multiplied by"
                value={draft.event}
                onChange={(part) => change({ event: { ...draft.event, ...part } })}
              />
            </div>
          </Section>

          <Section title="Normal waits" hint="The wait at each stop at a quiet time with a medium crowd.">
            {draft.stops.map((stop, index) => {
              const update = (part: Partial<typeof stop>) => change({ stops: replaced(draft.stops, index, part) })
              return (
                <fieldset className="settings-item" key={stop.stop}>
                  <legend>{stopName(stop.stop)}</legend>
                  <div className="settings-row">
                    <NumberInput
                      label="Normal wait in minutes"
                      min={1}
                      max={180}
                      step={1}
                      value={stop.normalMinutes}
                      onChange={(normalMinutes) => update({ normalMinutes })}
                    />
                    <Select
                      label="Why people wait here"
                      value={stop.type}
                      options={Object.keys(TYPE_LABELS) as StopType[]}
                      names={TYPE_LABELS}
                      onChange={(type) => update({ type })}
                    />
                    <ConfidenceSelect value={stop.confidence} onChange={(confidence) => update({ confidence })} />
                  </div>
                </fieldset>
              )
            })}
          </Section>

          <Section
            title="Rush hours and other time periods"
            hint="1 means no change, 1.5 means the wait is one and a half times as long."
          >
            {draft.periods.map((period, index) => (
              <PeriodEditor
                key={period.id}
                period={period}
                onChange={(part) => change({ periods: replaced(draft.periods, index, part) })}
                onRemove={() => change({ periods: without(draft.periods, index) })}
              />
            ))}
            <button
              type="button"
              className="btn"
              onClick={() =>
                change({
                  periods: [
                    ...draft.periods,
                    {
                      id: `period-${Date.now()}`,
                      name: '',
                      days: ['MONDAY'],
                      start: '12:00',
                      end: '14:00',
                      lectureDaysOnly: true,
                      effects: [{ stop: ALL_BUS_STOPS[0], multiplier: 1.2, confidence: 'GUESS' }],
                    },
                  ],
                })
              }
            >
              Add a time period
            </button>
          </Section>

          <Section
            title="Stops that take buses from others"
            hint="When the first stop has an extreme queue, buses go there and the wait at the second stop grows."
          >
            {draft.busPulls.map((pull, index) => {
              const update = (part: Partial<typeof pull>) => change({ busPulls: replaced(draft.busPulls, index, part) })
              return (
                <div className="settings-row" key={index}>
                  <Select label="Long queue at" value={pull.from} options={ALL_BUS_STOPS} names={stopName} onChange={(from) => update({ from })} />
                  <Select label="Takes buses from" value={pull.to} options={ALL_BUS_STOPS} names={stopName} onChange={(to) => update({ to })} />
                  <BeliefFields label="Wait there is multiplied by" value={pull} onChange={update} />
                  <RemoveButton
                    what={`${stopName(pull.from)} to ${stopName(pull.to)}`}
                    onClick={() => change({ busPulls: without(draft.busPulls, index) })}
                  />
                </div>
              )
            })}
            <button
              type="button"
              className="btn"
              onClick={() =>
                change({
                  busPulls: [
                    ...draft.busPulls,
                    { from: ALL_BUS_STOPS[0], to: ALL_BUS_STOPS[1], multiplier: 1.2, confidence: 'GUESS' },
                  ],
                })
              }
            >
              Add a pair of stops
            </button>
          </Section>

          <Section title="Crowds" hint="How much an extreme crowd changes the wait, compared with a medium one.">
            <div className="settings-row">
              <BeliefFields
                label="Extreme crowd, busy stops"
                value={draft.crowdAtBusyStops}
                onChange={(part) => change({ crowdAtBusyStops: { ...draft.crowdAtBusyStops, ...part } })}
              />
            </div>
            <div className="settings-row">
              <BeliefFields
                label="Extreme crowd, stops with few buses"
                value={draft.crowdAtFewBusStops}
                onChange={(part) => change({ crowdAtFewBusStops: { ...draft.crowdAtFewBusStops, ...part } })}
              />
            </div>
            <div className="settings-row">
              <NumberInput
                label="Ignore people who left within (minutes)"
                min={0}
                max={30}
                step={1}
                value={draft.ignoreLeftUnderMinutes}
                onChange={(ignoreLeftUnderMinutes) => change({ ignoreLeftUnderMinutes })}
              />
            </div>
          </Section>

          <Section
            title="Semesters"
            hint="Each semester starts from what the one before it learned. Lectures begin with the semester."
          >
            {draft.semesters.map((semester, index) => {
              const update = (part: Partial<typeof semester>) => change({ semesters: replaced(draft.semesters, index, part) })
              return (
                <div className="settings-row" key={index}>
                  <TextInput label="Semester" value={semester.name} onChange={(name) => update({ name })} />
                  <TextInput label="Starts" type="date" value={semester.start} onChange={(start) => update({ start })} />
                  <TextInput label="Lectures end" type="date" value={semester.lecturesEnd} onChange={(lecturesEnd) => update({ lecturesEnd })} />
                  <TextInput label="Ends" type="date" value={semester.end} onChange={(end) => update({ end })} />
                  <RemoveButton what={semester.name} onClick={() => change({ semesters: without(draft.semesters, index) })} />
                </div>
              )
            })}
            <button
              type="button"
              className="btn"
              onClick={() => change({ semesters: [...draft.semesters, { name: '', start: '', end: '', lecturesEnd: '' }] })}
            >
              Add a semester
            </button>
          </Section>

          <Section title="Report by email" hint="A PDF with the accuracy, the progress and what stands out.">
            <label className="check">
              <input type="checkbox" checked={report.enabled} onChange={(e) => changeReport({ enabled: e.target.checked })} />
              Send it automatically
            </label>
            <div className="settings-row">
              <Select
                label="How often"
                value={report.frequency}
                options={['WEEKLY', 'MONTHLY'] as const}
                names={{ WEEKLY: 'Every week', MONTHLY: 'Once a month' }}
                onChange={(frequency) => changeReport({ frequency })}
              />
              <Select
                label={report.frequency === 'WEEKLY' ? 'Day' : 'First of the month'}
                value={report.day}
                options={DAYS}
                names={dayLabel}
                onChange={(day) => changeReport({ day })}
              />
              <NumberInput label="Hour (0 to 23)" min={0} max={23} step={1} value={report.hour} onChange={(hour) => changeReport({ hour })} />
              <TextInput
                label="Send to"
                type="email"
                value={report.email ?? ''}
                placeholder={saved.defaultReportEmail}
                onChange={(email) => changeReport({ email: email.trim() || null })}
              />
            </div>
          </Section>

          {error && (
            <div className="message message-error" role="alert">
              {error}
            </div>
          )}
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={!changed}>
              {saving ? 'Saving and training...' : 'Save settings'}
            </button>
            <button type="button" className="btn" disabled={!changed} onClick={() => setDraft(saved.settings)}>
              Undo changes
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  )
}
