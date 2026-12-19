import { LTTB } from 'downsample'
import { convertFitDataLength } from '@/lib/converter'
import { isValidCoordinate } from '@/lib/geoUtils'
import type { ParsedFit } from '@/model/fitParser'
import type { ElevationSample, GeoPoint, ShareStats } from './types'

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

  const ascentM = isPositiveNumber(session?.total_ascent)
    ? convertFitDataLength(session.total_ascent, 'm')
    : 0

  const firstTimestamp = toValidDate(records[0]?.timestamp)
  const lastTimestamp = toValidDate(records[records.length - 1]?.timestamp)
  const durationSec = isPositiveNumber(session?.total_timer_time)
    ? session.total_timer_time
    : (firstTimestamp && lastTimestamp
      ? Math.max(0, (lastTimestamp.getTime() - firstTimestamp.getTime()) / 1000)
      : 0)

  const speedKmh = session?.enhanced_avg_speed ?? session?.avg_speed

  return {
    distanceKm,
    ascentM,
    durationSec,
    maxElevationM: findMaxElevationM(records),
    avgHeartRate: isPositiveNumber(session?.avg_heart_rate) ? Math.round(session.avg_heart_rate) : null,
    avgPaceSecPerKm: calcPaceSecPerKm(speedKmh, distanceKm, durationSec),
    avgSpeedKmh: calcAvgSpeedKmh(speedKmh, distanceKm, durationSec),
    activityName: getActivityName(fileName, fallbackName),
  }
}

export function extractTrackPoints(fitData: ParsedFit, maxPoints = MAX_TRACK_POINTS): GeoPoint[] {
  const points = (fitData.records ?? []).flatMap((record) => {
    const lat = record.position_lat
    const lng = record.position_long
    return isValidCoordinate(lat, lng) ? [{
      lat: lat as number,
      lng: lng as number 
    }] : []
  })

  if (points.length <= maxPoints || maxPoints < 2) {
    return points
  }

  // Uniform stride keeps the 2D shape (LTTB is built for 1D time-series) and always keeps first/last point.
  const step = (points.length - 1) / (maxPoints - 1)
  return Array.from({ length: maxPoints }, (_, i) => points[Math.round(i * step)])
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
