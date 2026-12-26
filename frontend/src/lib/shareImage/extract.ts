import { LTTB } from 'downsample'
import { convertFitDataLength } from '@/lib/converter'
import { calculateDistance, isValidCoordinate } from '@/lib/geoUtils'
import type { ParsedFit, ParsedRecord } from '@/model/fitParser'
import { buildRecentHeartRate, buildTimerClock, pausesFromEvents } from './timerClock'
import type { ElevationSample, GeoPoint, ShareStats, TrackTimelinePoint } from './types'

const SECONDS_PER_HOUR = 3600

export const MAX_TRACK_POINTS = 2000
export const MAX_ELEVATION_SAMPLES = 400

const FILE_EXTENSION_PATTERN = /\.[^./\\]+$/

function toValidDate(value: unknown): Date | null {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return value
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const date = new Date(value)
    return isNaN(date.getTime()) ? null : date
  }
  return null
}

function isPositiveNumber(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && value > 0
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && isFinite(value) ? value : null
}

/** Last finite positive `distance` of the records (the final record may lack the field). */
export function findLastPositiveDistance(records: { distance?: number; }[]): number {
  for (let i = records.length - 1; i >= 0; i--) {
    const value = records[i].distance
    if (isPositiveNumber(value)) {
      return value
    }
  }
  return 0
}

/** Highest altitude in meters. Plain loop: spreading a huge array into Math.max overflows the call stack. */
export function findMaxElevationM(records: { enhanced_altitude?: number; altitude?: number; }[]): number | null {
  let max: number | null = null
  for (const record of records) {
    const altitude = record.enhanced_altitude ?? record.altitude
    if (typeof altitude === 'number' && isFinite(altitude) && (max === null || altitude > max)) {
      max = altitude
    }
  }
  return max === null ? null : Math.round(convertFitDataLength(max, 'm'))
}

/** Average speed in km/h from the session value, else from distance and time. Null when unknown or not positive. */
export function calcAvgSpeedKmh(speedKmh: number | undefined, distanceKm: number, durationSec: number): number | null {
  if (typeof speedKmh === 'number' && isFinite(speedKmh)) {
    return speedKmh > 0 ? speedKmh : null
  }
  if (distanceKm > 0 && durationSec > 0) {
    return distanceKm / (durationSec / SECONDS_PER_HOUR)
  }
  return null
}

/** Pace in sec/km from average speed (km/h), else from distance and time. Null when unknown or zero speed. */
export function calcPaceSecPerKm(speedKmh: number | undefined, distanceKm: number, durationSec: number): number | null {
  if (isPositiveNumber(speedKmh)) {
    return SECONDS_PER_HOUR / speedKmh
  }
  if (distanceKm > 0 && durationSec > 0) {
    return durationSec / distanceKm
  }
  return null
}

export function getActivityName(fileName: string | undefined, fallback: string): string {
  const name = fileName?.replace(FILE_EXTENSION_PATTERN, '').trim()
  return name ? name : fallback
}

export function extractShareStats(fitData: ParsedFit, fileName?: string, fallbackName = ''): ShareStats {
  const session = fitData.sessions?.[0]
  const records = fitData.records ?? []

  const distanceKm = isPositiveNumber(session?.total_distance)
    ? session.total_distance
    : findLastPositiveDistance(records)

  const maxElevationM = findMaxElevationM(records)
  const totalAscent = finiteOrNull(session?.total_ascent)
  // Never estimated here. Without any altitude a total of 0 only means "not measured".
  const ascentM = totalAscent !== null && (totalAscent > 0 || (totalAscent === 0 && maxElevationM !== null))
    ? convertFitDataLength(totalAscent, 'm')
    : null

  const firstTimestamp = toValidDate(records[0]?.timestamp)
  const lastTimestamp = toValidDate(records[records.length - 1]?.timestamp)
  const durationSec = isPositiveNumber(session?.total_timer_time)
    ? session.total_timer_time
    : (firstTimestamp && lastTimestamp
      ? Math.max(0, (lastTimestamp.getTime() - firstTimestamp.getTime()) / 1000)
      : 0)

  const speedKmh = session?.enhanced_avg_speed ?? session?.avg_speed
  // Pace and speed are derived from time, so they are unknown without it.
  const hasTime = durationSec > 0

  return {
    distanceKm,
    ascentM,
    durationSec,
    maxElevationM,
    avgHeartRate: isPositiveNumber(session?.avg_heart_rate) ? Math.round(session.avg_heart_rate) : null,
    avgPaceSecPerKm: hasTime ? calcPaceSecPerKm(speedKmh, distanceKm, durationSec) : null,
    avgSpeedKmh: hasTime ? calcAvgSpeedKmh(speedKmh, distanceKm, durationSec) : null,
    activityName: getActivityName(fileName, fallbackName),
  }
}

type TrackRecord = ParsedRecord

/** Indices (into the full record list) of records with a valid coordinate, strided down to `maxPoints` (first / last kept). */
function selectTrackIndices(records: readonly TrackRecord[], maxPoints: number): number[] {
  const valid = records.flatMap((record, i) => (isValidCoordinate(record.position_lat, record.position_long) ? [i] : []))
  if (valid.length <= maxPoints || maxPoints < 2) {
    return valid
  }
  // Uniform stride keeps the 2D shape (LTTB is built for 1D time-series) and always keeps first/last point.
  const step = (valid.length - 1) / (maxPoints - 1)
  return Array.from({ length: maxPoints }, (_, i) => valid[Math.round(i * step)])
}

export function extractTrackPoints(fitData: ParsedFit, maxPoints = MAX_TRACK_POINTS): GeoPoint[] {
  const records = fitData.records ?? []
  return selectTrackIndices(records, maxPoints).map(i => ({
    lat: records[i].position_lat as number,
    lng: records[i].position_long as number,
  }))
}

/**
 * Per-point timer time (pauses excluded) / distance / recent heart rate / altitude, index-aligned with
 * `extractTrackPoints` (same maxPoints). Clock and heart rate are computed on the full record list,
 * so downsampling does not thin out the heart rate window.
 */
export function extractTrackTimeline(fitData: ParsedFit, maxPoints = MAX_TRACK_POINTS): TrackTimelinePoint[] {
  const records = fitData.records ?? []
  const indices = selectTrackIndices(records, maxPoints)
  const timesMs = records.map(record => toValidDate(record.timestamp)?.getTime() ?? null)
  const lastMs = timesMs.reduce<number>((max, t) => (t !== null && t > max ? t : max), 0)
  const pauses = pausesFromEvents(
    (fitData.events ?? []).map(e => ({
      event: e.event,
      event_type: e.event_type,
      timeMs: toValidDate(e.timestamp)?.getTime() ?? null,
    })),
    lastMs,
  )
  const clock = buildTimerClock(records.map((record, i) => ({
    timeMs: timesMs[i],
    distanceKm: finiteOrNull(record.distance),
    lat: finiteOrNull(record.position_lat),
    lng: finiteOrNull(record.position_long),
  })), pauses)
  const recentHeartRate = buildRecentHeartRate(clock, records.map(record => finiteOrNull(record.heart_rate)))

  const hasDistance = indices.some(i => (finiteOrNull(records[i].distance) ?? 0) > 0)
  let fallbackKm = 0
  return indices.map((recordIndex, n) => {
    const record = records[recordIndex]
    const altitude = finiteOrNull(record.enhanced_altitude ?? record.altitude)
    if (!hasDistance && n > 0) {
      const prev = records[indices[n - 1]]
      fallbackKm += calculateDistance(
        prev.position_lat as number,
        prev.position_long as number,
        record.position_lat as number,
        record.position_long as number,
      )
    }
    return {
      elapsedSec: clock[recordIndex],
      distanceKm: hasDistance ? finiteOrNull(record.distance) : fallbackKm,
      heartRate: recentHeartRate[recordIndex],
      altitudeM: altitude === null ? null : convertFitDataLength(altitude, 'm'),
    }
  })
}

/** LTTB downsampling that always keeps the true highest point (LTTB may drop it). */
export function downsampleKeepingPeak(raw: [number, number][], maxSamples: number): [number, number][] {
  if (raw.length <= maxSamples) {
    return raw
  }
  const sampled = LTTB(raw, maxSamples) as [number, number][]

  let peak = raw[0]
  for (const point of raw) {
    if (point[1] > peak[1]) {
      peak = point
    }
  }
  if (sampled.some(point => point[1] >= peak[1])) {
    return sampled
  }
  return [...sampled, peak].sort((a, b) => a[0] - b[0])
}

export function extractElevationSamples(fitData: ParsedFit, maxSamples = MAX_ELEVATION_SAMPLES): ElevationSample[] {
  const raw = (fitData.records ?? []).flatMap((record) => {
    const altitude = record.enhanced_altitude ?? record.altitude
    return (
      typeof record.distance === 'number' && isFinite(record.distance) &&
      typeof altitude === 'number' && isFinite(altitude)
    )
      ? [[record.distance, convertFitDataLength(altitude, 'm')] as [number, number]]
      : []
  })

  return downsampleKeepingPeak(raw, maxSamples).map(([distanceKm, elevationM]) => ({
    distanceKm,
    elevationM 
  }))
}
