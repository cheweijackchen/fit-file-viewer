import { parseGPXWithCustomParser, type Extensions, type ParsedGPX, type Point } from '@we-gold/gpxjs'
import { calculateDistance } from '@/lib/geoUtils'
import type { ParsedFit, ParsedRecord } from '@/model/fitParser'

const MS_PER_SECOND = 1000
const SECONDS_PER_HOUR = 3600
const METERS_PER_KM = 1000

/**
 * A single segment longer than this is treated as a GPS glitch and not added to the cumulative distance.
 * `MAX_SEGMENT_DISTANCE_KM` (1 km) is a map-rendering gap threshold and is too strict here:
 * planned routes and low-frequency recordings legitimately have points several km apart.
 */
const MAX_PLAUSIBLE_SEGMENT_KM = 100
const MAX_HEART_RATE = 300
const MAX_CADENCE = 300
const MIN_ELEVATION_M = -500
const MAX_ELEVATION_M = 9000

/** Thrown when the GPX source is not well-formed XML. */
export class GpxMalformedError extends Error {
  constructor() {
    super('GPX file is not valid XML')
    this.name = 'GpxMalformedError'
  }
}

/**
 * Parse GPX text with the browser DOMParser and reject malformed XML
 * (gpxjs itself ignores `parsererror` and would silently return a truncated track).
 */
export function parseGpxSource(source: string): ParsedGPX {
  const [gpx, error] = parseGPXWithCustomParser(source, (text) => {
    const doc = new DOMParser().parseFromString(text, 'text/xml')
    return doc.getElementsByTagName('parsererror').length > 0 ? null : doc
  })
  if (error || !gpx) {
    throw new GpxMalformedError()
  }
  return gpx
}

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

function isValidCoordinate(point: Point): boolean {
  const { latitude, longitude } = point
  return Number.isFinite(latitude) && Number.isFinite(longitude)
    && latitude >= -90 && latitude <= 90
    && longitude >= -180 && longitude <= 180
    && !(latitude === 0 && longitude === 0) // GPS "no fix" placeholder
}

function inRange(value: number | undefined, min: number, max: number, minExclusive = false): number | undefined {
  if (value === undefined || !Number.isFinite(value)) {
    return undefined
  }
  const aboveMin = minExclusive ? value > min : value >= min
  return aboveMin && value <= max ? value : undefined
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
  const points = collectPoints(gpx).filter(isValidCoordinate)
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
      const plausibleSegment = Number.isFinite(segmentKm) && segmentKm <= MAX_PLAUSIBLE_SEGMENT_KM
      if (plausibleSegment) {
        cumulativeKm += segmentKm
      }

      const previousTime = validTime(previous)
      if (plausibleSegment && time && previousTime) {
        const hours = (time.getTime() - previousTime.getTime()) / MS_PER_SECOND / SECONDS_PER_HOUR
        if (hours > 0) {
          speed = segmentKm / hours
        }
      }
    }

    const elevationM = inRange(point.elevation ?? undefined, MIN_ELEVATION_M, MAX_ELEVATION_M)
    const elevationKm = elevationM !== undefined ? elevationM / METERS_PER_KM : undefined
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

    const heartRate = inRange(findExtensionNumber(point.extensions, 'hr'), 0, MAX_HEART_RATE, true)
    if (heartRate !== undefined) {
      hrSum += heartRate
      hrCount += 1
    }
    const cadence = inRange(findExtensionNumber(point.extensions, 'cad'), 0, MAX_CADENCE)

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

  // accumulate in a loop: Math.min(...times) throws RangeError on very large arrays
  let minTime = Infinity
  let maxTime = -Infinity
  let timeCount = 0
  for (const point of points) {
    const time = validTime(point)
    if (time) {
      const ms = time.getTime()
      minTime = Math.min(minTime, ms)
      maxTime = Math.max(maxTime, ms)
      timeCount += 1
    }
  }
  const startTime = timeCount > 0 ? new Date(minTime) : undefined
  const elapsedSeconds = timeCount > 1 ? (maxTime - minTime) / MS_PER_SECOND : undefined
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
