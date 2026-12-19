import type { Extensions, ParsedGPX, Point } from '@we-gold/gpxjs'
import { calculateDistance } from '@/lib/geoUtils'
import type { ParsedFit, ParsedRecord } from '@/model/fitParser'

const MS_PER_SECOND = 1000
const SECONDS_PER_HOUR = 3600
const METERS_PER_KM = 1000

/** Thrown when the GPX file contains no usable points (tracks, routes or waypoints). */
export class GpxNoPointsError extends Error {
  constructor() {
    super('GPX file contains no track points')
    this.name = 'GpxNoPointsError'
  }
}

/** Strip the XML namespace prefix, e.g. `gpxtpx:hr` → `hr`. */
function localName(key: string): string {
  const index = key.lastIndexOf(':')
  return index === -1 ? key : key.slice(index + 1)
}

/** Recursively look up an extension value by its local name (namespace-agnostic). */
function findExtensionNumber(extensions: Extensions | null | undefined, name: string): number | undefined {
  if (!extensions) {
    return undefined
  }
  for (const [key, value] of Object.entries(extensions)) {
    if (typeof value === 'object') {
      const nested = findExtensionNumber(value, name)
      if (nested !== undefined) {
        return nested
      }
    } else if (localName(key) === name) {
      const parsed = Number(value)
      if (Number.isFinite(parsed)) {
        return parsed
      }
    }
  }
  return undefined
}

function collectPoints(gpx: ParsedGPX): Point[] {
  const trackPoints = gpx.tracks.flatMap(track => track.points)
  if (trackPoints.length > 0) {
    return trackPoints
  }

  const routePoints = gpx.routes.flatMap(route => route.points)
  if (routePoints.length > 0) {
    return routePoints
  }

  return gpx.waypoints.map(wp => ({
    latitude: wp.latitude,
    longitude: wp.longitude,
    elevation: wp.elevation,
    time: wp.time,
    extensions: null,
  }))
}

function validTime(point: Point): Date | undefined {
  return point.time instanceof Date && !isNaN(point.time.getTime()) ? point.time : undefined
}

/**
 * Convert a parsed GPX file into the `ParsedFit` shape consumed by the FIT File Viewer.
 * Units follow the FitParser config: km, km/h, seconds (see constants/fitData.ts).
 * Fields that cannot be derived (e.g. time-based values for a route file) are left undefined.
 */
export function gpxToParsedFit(gpx: ParsedGPX): ParsedFit {
  const points = collectPoints(gpx)
  if (points.length === 0) {
    throw new GpxNoPointsError()
  }

  let cumulativeKm = 0
  let ascentKm = 0
  let descentKm = 0
  let hrSum = 0
  let hrCount = 0
  let previous: Point | undefined
  let previousElevation: number | undefined

  const records: ParsedRecord[] = points.map((point) => {
    const time = validTime(point)
    let speed: number | undefined

    if (previous) {
      const segmentKm = calculateDistance(
        previous.latitude, previous.longitude, point.latitude, point.longitude
      )
      cumulativeKm += segmentKm

      const previousTime = validTime(previous)
      if (time && previousTime) {
        const hours = (time.getTime() - previousTime.getTime()) / MS_PER_SECOND / SECONDS_PER_HOUR
        if (hours > 0) {
          speed = segmentKm / hours
        }
      }
    }

    const elevationKm = point.elevation != null ? point.elevation / METERS_PER_KM : undefined
    if (elevationKm !== undefined) {
      if (previousElevation !== undefined) {
        const delta = elevationKm - previousElevation
        if (delta > 0) {
          ascentKm += delta
        } else {
          descentKm -= delta
        }
      }
      previousElevation = elevationKm
    }

    const heartRate = findExtensionNumber(point.extensions, 'hr')
    if (heartRate !== undefined && heartRate > 0) {
      hrSum += heartRate
      hrCount += 1
    }
    const cadence = findExtensionNumber(point.extensions, 'cad')

    previous = point

    return {
      timestamp: time,
      position_lat: point.latitude,
      position_long: point.longitude,
      distance: cumulativeKm,
      altitude: elevationKm,
      enhanced_altitude: elevationKm,
      enhanced_speed: speed,
      heart_rate: heartRate,
      cadence,
    }
  })

  const times = points.flatMap((point) => {
    const time = validTime(point)
    return time ? [time.getTime()] : []
  })
  const startTime = times.length > 0 ? new Date(Math.min(...times)) : undefined
  const elapsedSeconds = times.length > 1
    ? (Math.max(...times) - Math.min(...times)) / MS_PER_SECOND
    : undefined
  const hasElapsed = elapsedSeconds !== undefined && elapsedSeconds > 0

  return {
    records,
    sessions: [{
      start_time: startTime,
      total_distance: cumulativeKm,
      total_ascent: ascentKm,
      total_descent: descentKm,
      total_timer_time: hasElapsed ? elapsedSeconds : undefined,
      avg_heart_rate: hrCount > 0 ? Math.round(hrSum / hrCount) : undefined,
      enhanced_avg_speed: hasElapsed ? cumulativeKm / (elapsedSeconds / SECONDS_PER_HOUR) : undefined,
    }],
  }
}
