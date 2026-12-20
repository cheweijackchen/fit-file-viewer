import {
  FLYOVER_ALTITUDE_SMOOTH_RATIO,
  FLYOVER_HEADING_SMOOTH_RATIO,
  FLYOVER_LOOK_AHEAD_MIN_M,
  FLYOVER_LOOK_AHEAD_RATIO,
  FLYOVER_ROUTE_SAMPLES,
} from './constants'
import { bearingBetween, createLocalFrame, lerp, type LocalFrame, type LocalPoint, smoothGaussian, toLocal, unwrapDegrees } from './geo'

export interface FlyoverTrackPoint {
  lat: number;
  lng: number;
  /** Meters; missing data should be passed as 0 (the camera then simply stays level). */
  altitudeM: number;
}

export interface FlyoverGeoPoint {
  lng: number;
  lat: number;
  altM: number;
}

export interface FlyoverRoute {
  totalM: number;
  /** Bounding-box center of the track (the panorama target). */
  center: FlyoverGeoPoint;
  frame: LocalFrame;
  /** Route samples in local meters (east / north), equally spaced along the route. */
  samples: LocalPoint[];
  /** Position at `distanceM` along the route (clamped). */
  pointAt: (distanceM: number) => FlyoverGeoPoint;
  /** Smoothed, unwrapped heading (degrees) at `distanceM` along the route (clamped). */
  headingAt: (distanceM: number) => number;
  /** Raw per-sample direction (degrees, unwrapped) between consecutive samples. */
  rawSegmentHeadings: number[];
}

const METERS_TO_DEG_LAT = 180 / (Math.PI * 6_371_008.8)

function toGeo(point: LocalPoint, frame: LocalFrame): { lng: number; lat: number; } {
  return {
    lat: frame.lat0 + (point.y * METERS_TO_DEG_LAT),
    lng: frame.lng0 + ((point.x * METERS_TO_DEG_LAT) / frame.cosLat0),
  }
}

/** Index of the last element <= value in an ascending array. */
function lastIndexAtOrBelow(sorted: readonly number[], value: number): number {
  let lo = 0
  let hi = sorted.length - 1
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (sorted[mid] <= value) {
      lo = mid
    } else {
      hi = mid - 1
    }
  }
  return lo
}

/**
 * Resamples the track into equally spaced points and derives a smooth heading for each:
 * the direction towards a point `lookAhead` further along, Gaussian-smoothed over a wide window,
 * so that switchbacks do not whip the camera left and right.
 */
export function buildFlyoverRoute(points: readonly FlyoverTrackPoint[]): FlyoverRoute {
  if (points.length === 0) {
    throw new Error('A flyover needs at least one track point')
  }
  const lats = points.map(p => p.lat)
  const lngs = points.map(p => p.lng)
  const centerLat = (Math.min(...lats) + Math.max(...lats)) / 2
  const centerLng = (Math.min(...lngs) + Math.max(...lngs)) / 2
  const frame = createLocalFrame(centerLat, centerLng)

  const local = points.map(p => toLocal(p.lat, p.lng, frame))
  const cumulative: number[] = [0]
  for (let i = 1; i < local.length; i++) {
    cumulative.push(cumulative[i - 1] + Math.hypot(local[i].x - local[i - 1].x, local[i].y - local[i - 1].y))
  }
  const totalM = cumulative[cumulative.length - 1]
  const count = FLYOVER_ROUTE_SAMPLES
  const stepM = totalM / (count - 1)

  const rawSamples: LocalPoint[] = []
  const rawAltitudes: number[] = []
  for (let k = 0; k < count; k++) {
    const d = k * stepM
    const i = Math.min(lastIndexAtOrBelow(cumulative, d), local.length - 1)
    const next = Math.min(i + 1, local.length - 1)
    const span = cumulative[next] - cumulative[i]
    const f = span > 0 ? Math.min(1, (d - cumulative[i]) / span) : 0
    rawSamples.push({
      x: lerp(local[i].x, local[next].x, f),
      y: lerp(local[i].y, local[next].y, f),
    })
    rawAltitudes.push(lerp(points[i].altitudeM, points[next].altitudeM, f))
  }
  const samples = rawSamples
  const altitudes = smoothGaussian(rawAltitudes, (FLYOVER_ALTITUDE_SMOOTH_RATIO * (count - 1)) / 4)

  function positionAtSample(index: number): LocalPoint {
    const clamped = Math.min(count - 1, Math.max(0, index))
    const i = Math.floor(clamped)
    const next = Math.min(i + 1, count - 1)
    const f = clamped - i
    return {
      x: lerp(samples[i].x, samples[next].x, f),
      y: lerp(samples[i].y, samples[next].y, f),
    }
  }

  const lookAheadM = Math.max(FLYOVER_LOOK_AHEAD_MIN_M, totalM * FLYOVER_LOOK_AHEAD_RATIO)
  const lookAheadSamples = stepM > 0 ? lookAheadM / stepM : 0
  const headingsRaw: number[] = []
  for (let k = 0; k < count; k++) {
    // Near the end there is nothing ahead: keep the direction of the final stretch.
    const from = Math.max(0, Math.min(k, (count - 1) - lookAheadSamples))
    const to = Math.min(count - 1, from + lookAheadSamples)
    headingsRaw.push(totalM > 0 ? bearingBetween(positionAtSample(from), positionAtSample(to)) : 0)
  }
  const headings = smoothGaussian(unwrapDegrees(headingsRaw), (FLYOVER_HEADING_SMOOTH_RATIO * (count - 1)) / 4)

  const rawSegmentHeadings = unwrapDegrees(samples.slice(1).map((p, i) => (
    totalM > 0 ? bearingBetween(samples[i], p) : 0
  )))

  function sampleIndexOf(distanceM: number): number {
    return stepM > 0 ? Math.min(count - 1, Math.max(0, distanceM / stepM)) : 0
  }

  function interpolate(values: readonly number[], index: number): number {
    const i = Math.floor(index)
    const next = Math.min(i + 1, count - 1)
    return lerp(values[i], values[next], index - i)
  }

  return {
    totalM,
    center: {
      lng: centerLng,
      lat: centerLat,
      altM: altitudes.reduce((sum, a) => sum + a, 0) / count,
    },
    frame,
    samples,
    rawSegmentHeadings,
    pointAt(distanceM) {
      const index = sampleIndexOf(distanceM)
      return {
        ...toGeo(positionAtSample(index), frame),
        altM: interpolate(altitudes, index) 
      }
    },
    headingAt(distanceM) {
      return interpolate(headings, sampleIndexOf(distanceM))
    },
  }
}
