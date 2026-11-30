/**
 * Bus stop locations enum.
 * Values are the slug sent to the backend (location field).
 * Labels are the human-readable names shown in the UI.
 */
export const BusStop = {
  CAMPUS_GATE: 'campus-gate',
  ROAD_7_GATE: 'road-7-gate',
  SUB_BUS_STOP: 'sub-bus-stop',
  FIRST_BUS_STOP: 'first-bus-stop',
} as const

export type BusStop = (typeof BusStop)[keyof typeof BusStop]

/** Display labels for each bus stop (what users see). */
export const BUS_STOP_LABELS: Record<BusStop, string> = {
  [BusStop.CAMPUS_GATE]: 'Campus Gate',
  [BusStop.ROAD_7_GATE]: 'Road 7 Gate',
  [BusStop.SUB_BUS_STOP]: 'SUB Bus Stop',
  [BusStop.FIRST_BUS_STOP]: 'First Bus Stop',
}

/** All bus stop values as an array — handy for dropdowns. */
export const ALL_BUS_STOPS: BusStop[] = Object.values(BusStop)
