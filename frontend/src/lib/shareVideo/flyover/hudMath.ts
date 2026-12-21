import type { FlyoverSegments } from './flyoverTimeline'
import type { ElevationSample } from '../../shareImage/types'
import { phaseProgress } from '../timeline'

const FULL_TURN = 360
const COMPASS_NAMES = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const
const COMPASS_SECTOR = FULL_TURN / COMPASS_NAMES.length
/** Intro: the HUD fades in over the first part of it, so it is already there when the flight starts. */
const INTRO_FADE_SHARE = 0.8
/** The marker frame fades over this long at each end of the travel (shorter travels: half of it each). */
const FRAME_FADE_MS = 400

/** Heading in [0, 360), whatever the input (negative, > 360). */
export function normalizeDegrees(deg: number): number {
  return ((deg % FULL_TURN) + FULL_TURN) % FULL_TURN
}

/** `N`, `NE`… of a heading, eight 45° sectors centered on the cardinal / intercardinal directions. */
export function compassName(deg: number): string {
  return COMPASS_NAMES[Math.round(normalizeDegrees(deg) / COMPASS_SECTOR) % COMPASS_NAMES.length]
}

/** `048° NE`: three digit degrees (rounded, 360 wraps to 000) and the direction. */
export function formatBearing(deg: number): string {
  const rounded = Math.round(normalizeDegrees(deg)) % FULL_TURN
  return `${String(rounded).padStart(3, '0')}° ${compassName(rounded)}`
}

export interface CompassTick {
  /** Heading of the tick in [0, 360). */
  deg: number;
  /** Degrees to the right (+) or left (-) of the current heading. */
  offsetDeg: number;
  /** Direction letters on the 45° ticks, null elsewhere. */
  label: string | null;
  /** Taller tick: every 45°. */
  major: boolean;
}

/** Ticks every `stepDeg` that fall within `halfSpanDeg` either side of `bearingDeg`, left to right. */
export function compassTicks(bearingDeg: number, halfSpanDeg: number, stepDeg: number): CompassTick[] {
  const bearing = normalizeDegrees(bearingDeg)
  const first = Math.ceil((bearing - halfSpanDeg) / stepDeg)
  const last = Math.floor((bearing + halfSpanDeg) / stepDeg)
  const ticks: CompassTick[] = []
  for (let n = first; n <= last; n++) {
    const deg = n * stepDeg
    const major = Math.abs(deg % COMPASS_SECTOR) < 1e-9
    ticks.push({
      deg: normalizeDegrees(deg),
      offsetDeg: deg - bearing,
      label: major ? compassName(deg) : null,
      major,
    })
  }
  return ticks
}

export interface AltitudeTick {
  valueM: number;
  /** Meters above (+) or below (-) the current altitude. */
  offsetM: number;
  /** Carries a number: every `labelEvery`-th tick. */
  labeled: boolean;
}

/** Ticks every `stepM` within `halfRangeM` of `altitudeM`, lowest first; every `labelEvery`-th is labeled. */
export function altitudeTicks(altitudeM: number, halfRangeM: number, stepM: number, labelEvery: number): AltitudeTick[] {
  const first = Math.ceil((altitudeM - halfRangeM) / stepM)
  const last = Math.floor((altitudeM + halfRangeM) / stepM)
  const ticks: AltitudeTick[] = []
  for (let n = first; n <= last; n++) {
    const valueM = n * stepM
    ticks.push({
      valueM,
      offsetM: valueM - altitudeM,
      labeled: ((n % labelEvery) + labelEvery) % labelEvery === 0,
    })
  }
  return ticks
}

/** Elevation at `distanceKm` along the profile (linear between samples, clamped to its ends); null for an empty profile. */
export function interpolateElevation(samples: readonly ElevationSample[], distanceKm: number): number | null {
  if (samples.length === 0) {
    return null
  }
  if (distanceKm <= samples[0].distanceKm) {
    return samples[0].elevationM
  }
  const last = samples[samples.length - 1]
  if (distanceKm >= last.distanceKm) {
    return last.elevationM
  }
  let low = 0
  let high = samples.length - 1
  while (high - low > 1) {
    const mid = (low + high) >> 1
    if (samples[mid].distanceKm <= distanceKm) {
      low = mid
    } else {
      high = mid
    }
  }
  const a = samples[low]
  const b = samples[high]
  const span = b.distanceKm - a.distanceKm
  return span <= 0 ? b.elevationM : a.elevationM + (((distanceKm - a.distanceKm) / span) * (b.elevationM - a.elevationM))
}

/** Total climbed meters of the profile up to `distanceKm` (only the rises count; the last step is cut at the distance). */
export function cumulativeAscent(samples: readonly ElevationSample[], distanceKm: number): number {
  let total = 0
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1]
    if (a.distanceKm >= distanceKm) {
      break
    }
    const end = Math.min(samples[i].distanceKm, distanceKm)
    const endElevation = end === samples[i].distanceKm ? samples[i].elevationM : (interpolateElevation(samples, end) ?? a.elevationM)
    total += Math.max(0, endElevation - a.elevationM)
  }
  return total
}

export interface HudVisibility {
  /** Altitude tape, distance bar and readouts: in from the start, stay (they hold the final values at the end). */
  base: number;
  /** Compass: it only means something while the camera follows the route, so it leaves with the flat view. */
  follow: number;
  /**
   * Frame around the moving point (and the climb next to it): only the travel keeps the point at that fixed screen spot,
   * so it fades in right after the intro and out right before the outro.
   */
  frame: number;
}

/** How visible each HUD group is at `tMs` of the five-part timeline. */
export function hudVisibility(tMs: number, segments: FlyoverSegments): HudVisibility {
  const base = phaseProgress(tMs, 0, segments.introEnd * INTRO_FADE_SHARE)
  const leaving = 1 - phaseProgress(tMs, segments.outroEnd, segments.flatTransitionEnd)
  const fade = Math.min(FRAME_FADE_MS, (segments.travelEnd - segments.introEnd) / 2)
  const frame = phaseProgress(tMs, segments.introEnd, segments.introEnd + fade)
    * (1 - phaseProgress(tMs, segments.travelEnd - fade, segments.travelEnd))
  return {
    base,
    follow: base * leaving,
    frame,
  }
}
