import type { TrackTimelinePoint } from '../shareImage/types'

/** Official (session) values the per-point series is scaled to, so the video ends exactly on the shown stats. */
export interface ActivityTotals {
  distanceKm: number;
  durationSec: number;
  ascentM: number;
  maxElevationM: number | null;
}

export interface ActivitySample {
  elapsedSec: number;
  distanceKm: number;
  ascentM: number;
  /** Highest point so far; null when the activity has no altitude data. */
  maxElevationM: number | null;
  /** Instant pace over a distance window; null when it cannot be computed. */
  paceSecPerKm: number | null;
  speedKmh: number | null;
  /** Altitude at the current position; undefined when the activity has no altitude data. */
  altitudeM: number | undefined;
  /** Mean heart rate of the last few timer seconds; null before any reading. */
  heartRate: number | null;
}

export interface ActivitySeries {
  pointCount: number;
  /** Values at `index` plus `local` (0..1) of the way to `index + 1`; O(log n). */
  sampleAt: (index: number, local: number) => ActivitySample;
}

export const PACE_WINDOW_MIN_KM = 0.2
const PACE_WINDOW_DIVISOR = 50
/** Shortest window that still gives a meaningful pace (shorter = still at the start). */
const MIN_PACE_WINDOW_KM = 0.01
/** Slower than this reads as "not moving"; also keeps the text width bounded. */
export const MAX_PACE_SEC_PER_KM = 3599
/** Faster than this is a GPS jump, not hiking; keeps the speed text within "99.9". */
export const MAX_SPEED_KMH = 99.9
const SECONDS_PER_HOUR = 3600

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0))
}

function lerp(a: number, b: number, t: number): number {
  return t >= 1 ? b : a + ((b - a) * t)
}

/** Fills gaps with the previous value (leading gaps with the first known one); null when nothing is known. */
function fillGaps(values: (number | null)[]): number[] | null {
  const firstKnown = values.find(v => v !== null)
  if (firstKnown === undefined || firstKnown === null) {
    return null
  }
  let last = firstKnown
  return values.map((v) => {
    last = v ?? last
    return last
  })
}

/** Carries the last known value forward; leading gaps stay null. */
function fillForwardOnly(values: (number | null)[]): (number | null)[] {
  let last: number | null = null
  return values.map((v) => {
    last = v ?? last
    return last
  })
}

/** Makes a sequence non-decreasing (a noisy record never moves the clock / odometer backwards). */
function toMonotone(values: number[]): number[] {
  let max = -Infinity
  return values.map((v) => {
    max = Math.max(max, v)
    return max
  })
}

/**
 * Scales a non-decreasing cumulative series so it ends on `official`. Without a usable raw series
 * the value ramps linearly over the point index instead.
 */
function normalizeCumulative(raw: number[] | null, official: number, count: number): number[] {
  const target = Number.isFinite(official) ? Math.max(0, official) : 0
  const total = raw ? raw[raw.length - 1] - raw[0] : 0
  if (raw && total > 0) {
    return raw.map(v => ((v - raw[0]) / total) * target)
  }
  return Array.from({ length: count }, (_, i) => (count > 1 ? (i / (count - 1)) * target : 0))
}

/** First index in [0, length] for which `isAfter` holds (`isAfter` must be monotone). */
function firstIndexWhere(length: number, isAfter: (index: number) => boolean): number {
  let lo = 0
  let hi = length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (isAfter(mid)) {
      hi = mid
    } else {
      lo = mid + 1
    }
  }
  return lo
}

/**
 * Precomputes cumulative arrays from the per-point timeline. Distance, time and ascent are scaled to
 * the official totals; every sample afterwards costs O(log n).
 * Returns null when there are no points.
 */
export function createActivitySeries(
  timeline: readonly TrackTimelinePoint[],
  totals: ActivityTotals,
): ActivitySeries | null {
  const n = timeline.length
  if (n === 0) {
    return null
  }

  const rawElapsed = fillGaps(timeline.map(p => p.elapsedSec))
  const rawElapsedMonotone = rawElapsed ? toMonotone(rawElapsed) : null
  const rawDistance = fillGaps(timeline.map(p => p.distanceKm))
  const distance = normalizeCumulative(rawDistance ? toMonotone(rawDistance) : null, totals.distanceKm, n)
  const elapsed = normalizeCumulative(rawElapsedMonotone, totals.durationSec, n)
  const altitude = fillGaps(timeline.map(p => p.altitudeM))
  const ascent = new Array<number>(n).fill(0)
  const peakSoFar = new Array<number>(n).fill(0)
  let rawAscent = 0
  if (altitude) {
    let peak = altitude[0]
    for (let i = 1; i < n; i++) {
      rawAscent += Math.max(0, altitude[i] - altitude[i - 1])
      ascent[i] = rawAscent
      peak = Math.max(peak, altitude[i])
      peakSoFar[i] = peak
    }
    peakSoFar[0] = altitude[0]
  }
  const officialAscent = Number.isFinite(totals.ascentM) ? Math.max(0, totals.ascentM) : 0
  const ascentScaled = officialAscent <= 0
    ? ascent.map(() => 0)
    : rawAscent > 0
      ? ascent.map(v => (v / rawAscent) * officialAscent)
      // Official climb but flat raw altitude: spread it over the distance.
      : distance.map(d => (distance[n - 1] > 0 ? (d / distance[n - 1]) * officialAscent : 0))

  // Highest point: scale the climb above the start so the series meets the official peak.
  const pointsPeak = altitude ? peakSoFar[n - 1] : null
  const startAltitude = altitude ? altitude[0] : 0
  const officialPeak = totals.maxElevationM !== null && Number.isFinite(totals.maxElevationM)
    ? totals.maxElevationM
    : null
  function shownPeak(peak: number, progress: number): number | null {
    if (pointsPeak === null) {
      return officialPeak
    }
    if (officialPeak === null) {
      return peak
    }
    if (pointsPeak > startAltitude && officialPeak > startAltitude) {
      return startAltitude + (((peak - startAltitude) / (pointsPeak - startAltitude)) * (officialPeak - startAltitude))
    }
    return peak + ((officialPeak - pointsPeak) * progress)
  }

  // Already a recent mean per point (computed on the full records); gaps keep the previous value.
  const heartRates = fillForwardOnly(timeline.map(p => (p.heartRate !== null && p.heartRate > 0 ? p.heartRate : null)))

  const totalDistance = distance[n - 1]
  const paceWindowKm = Math.max(PACE_WINDOW_MIN_KM, totalDistance / PACE_WINDOW_DIVISOR)

  function elapsedAtDistance(km: number): number {
    const k = firstIndexWhere(n, i => distance[i] >= km)
    if (k <= 0) {
      return elapsed[0]
    }
    if (k >= n) {
      return elapsed[n - 1]
    }
    const span = distance[k] - distance[k - 1]
    return lerp(elapsed[k - 1], elapsed[k], span > 0 ? (km - distance[k - 1]) / span : 1)
  }

  return {
    pointCount: n,
    sampleAt(rawIndex, rawLocal) {
      const index = Math.min(n - 1, Math.max(0, Math.floor(Number.isFinite(rawIndex) ? rawIndex : 0)))
      const next = Math.min(n - 1, index + 1)
      const local = next === index ? 0 : clamp01(rawLocal)

      const distanceKm = lerp(distance[index], distance[next], local)
      const elapsedSec = lerp(elapsed[index], elapsed[next], local)

      const windowKm = Math.min(distanceKm, paceWindowKm)
      const windowSec = elapsedSec - elapsedAtDistance(distanceKm - windowKm)
      let paceSecPerKm: number | null = null
      let speedKmh: number | null = null
      if (windowKm >= MIN_PACE_WINDOW_KM && windowSec > 0) {
        const pace = windowSec / windowKm
        const speed = (windowKm / windowSec) * SECONDS_PER_HOUR
        if (Number.isFinite(pace) && pace <= MAX_PACE_SEC_PER_KM && speed <= MAX_SPEED_KMH) {
          paceSecPerKm = pace
          speedKmh = speed
        }
      }

      const nearest = local >= 0.5 ? next : index
      const heartRate = heartRates[nearest]
      const progress = totalDistance > 0 ? distanceKm / totalDistance : (n > 1 ? (index + local) / (n - 1) : 1)

      return {
        elapsedSec,
        distanceKm,
        ascentM: lerp(ascentScaled[index], ascentScaled[next], local),
        maxElevationM: altitude
          ? shownPeak(Math.max(peakSoFar[index], lerp(altitude[index], altitude[next], local)), progress)
          : officialPeak,
        paceSecPerKm,
        speedKmh,
        altitudeM: altitude ? lerp(altitude[index], altitude[next], local) : undefined,
        heartRate: heartRate === null ? null : Math.round(heartRate),
      }
    },
  }
}
