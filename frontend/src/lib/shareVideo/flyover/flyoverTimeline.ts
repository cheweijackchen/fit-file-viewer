import {
  FLYOVER_DURATION_SECONDS,
  FLYOVER_FLAT_HOLD_SECONDS,
  FLYOVER_FLAT_TRANSITION_SECONDS,
  FLYOVER_INTRO_SECONDS,
  FLYOVER_MIN_TRAVEL_SECONDS,
  FLYOVER_OUTRO_SECONDS,
  FLYOVER_SECONDS_PER_KM,
} from './constants'

/** End time (ms) of each part; the video is: intro, travel, outro, flat transition, flat hold. */
export interface FlyoverSegments {
  introEnd: number;
  travelEnd: number;
  outroEnd: number;
  flatTransitionEnd: number;
  /** = total duration */
  holdEnd: number;
}

const FIXED_SECONDS = FLYOVER_INTRO_SECONDS + FLYOVER_OUTRO_SECONDS + FLYOVER_FLAT_TRANSITION_SECONDS + FLYOVER_FLAT_HOLD_SECONDS

/**
 * Splits the video into parts: the four non-travel parts have fixed lengths, the travel takes the rest.
 * When that would leave less than the minimum travel, the four fixed parts shrink by the same factor.
 */
export function computeFlyoverSegments(durationMs: number): FlyoverSegments {
  const total = durationMs / 1000
  const travelWanted = total - FIXED_SECONDS
  const scale = travelWanted >= FLYOVER_MIN_TRAVEL_SECONDS
    ? 1
    : Math.max(0, total - FLYOVER_MIN_TRAVEL_SECONDS) / FIXED_SECONDS
  const intro = FLYOVER_INTRO_SECONDS * scale
  const outro = FLYOVER_OUTRO_SECONDS * scale
  const transition = FLYOVER_FLAT_TRANSITION_SECONDS * scale
  const hold = FLYOVER_FLAT_HOLD_SECONDS * scale
  const travel = total - intro - outro - transition - hold
  const introEnd = intro * 1000
  const travelEnd = introEnd + (travel * 1000)
  const outroEnd = travelEnd + (outro * 1000)
  return {
    introEnd,
    travelEnd,
    outroEnd,
    flatTransitionEnd: outroEnd + (transition * 1000),
    holdEnd: durationMs,
  }
}

/** Default video length for a route of `distanceKm`, rounded to whole seconds and kept in the allowed range. */
export function getFlyoverDefaultDurationMs(distanceKm: number): number {
  const km = Number.isFinite(distanceKm) ? Math.max(0, distanceKm) : 0
  const seconds = Math.round(FIXED_SECONDS + (km * FLYOVER_SECONDS_PER_KM))
  return Math.min(FLYOVER_DURATION_SECONDS.max, Math.max(FLYOVER_DURATION_SECONDS.min, seconds)) * 1000
}
