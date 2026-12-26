import type { ParsedFit, ParsedRecord } from '@/model/fitParser'

const MIN_ELEVATION_M = -500
const MAX_ELEVATION_M = 9000
const METERS_PER_KM = 1000
/** The FIT epoch; GPS recordings cannot be older. */
const MIN_TIME_MS = Date.UTC(1989, 11, 31)
const MAX_TIME_MS = Date.UTC(2100, 0, 1)
const MAX_NAME_LENGTH = 100
/** Control characters and the bidirectional marks / overrides / isolates. */
const UNSAFE_NAME_CHARS = /[\p{Cc}\p{Bidi_Control}]/gu

export function isPlausibleTime(value: unknown): boolean {
  const ms = value instanceof Date ? value.getTime() : new Date(value as string | number).getTime()
  return ms >= MIN_TIME_MS && ms < MAX_TIME_MS
}

/** Altitude in the parser's length unit (km), or undefined when no place on earth has it. */
function plausibleAltitude(km: number | undefined): number | undefined {
  if (km === undefined) {
    return undefined
  }
  const meters = km * METERS_PER_KM
  return meters >= MIN_ELEVATION_M && meters <= MAX_ELEVATION_M ? km : undefined
}

function sanitizeRecord(record: ParsedRecord): ParsedRecord {
  // (0, 0) is the "no GPS fix" placeholder. Only the position goes, so time and heart rate stay aligned.
  const noFix = record.position_lat === 0 && record.position_long === 0
  return {
    ...record,
    position_lat: noFix ? undefined : record.position_lat,
    position_long: noFix ? undefined : record.position_long,
    altitude: plausibleAltitude(record.altitude),
    enhanced_altitude: plausibleAltitude(record.enhanced_altitude),
    timestamp: isPlausibleTime(record.timestamp) ? record.timestamp : undefined,
  }
}

export function sanitizeFitData(fitData: ParsedFit): ParsedFit {
  return {
    ...fitData,
    records: fitData.records?.map(sanitizeRecord),
    events: fitData.events?.filter(event => isPlausibleTime(event.timestamp)),
  }
}

/** Safe to draw and to use in a download name; may be empty. Cuts by code point, never inside a surrogate pair. */
export function sanitizeRouteName(name: string): string {
  return Array.from(name.replace(UNSAFE_NAME_CHARS, '').trim()).slice(0, MAX_NAME_LENGTH).join('').trim()
}
