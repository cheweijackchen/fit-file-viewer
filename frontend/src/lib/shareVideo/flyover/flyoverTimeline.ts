import {
  FLYOVER_CLOSING_MAX_SECONDS,
  FLYOVER_CLOSING_REST_SECONDS,
  FLYOVER_CLOSING_TAIL_SECONDS,
  FLYOVER_DEFAULT_PART_SECONDS,
  FLYOVER_DURATION_SECONDS,
  FLYOVER_MIN_TRAVEL_SECONDS,
  FLYOVER_SECONDS_PER_KM,
} from './constants'
import type { FlyoverPartSeconds } from '../types'

/** End time (ms) of each part; the video is: intro, travel, outro, flat transition, flat hold. */
export interface FlyoverSegments {
  introEnd: number;
  travelEnd: number;
  outroEnd: number;
  flatTransitionEnd: number;
  /** = total duration */
  holdEnd: number;
}

export interface FlyoverClosingWindow {
  startMs: number;
  /** The swap of the live values into the final ones is over. */
  endMs: number;
  /** Longer closing animations must be over by then. */
  settledMs: number;
}

const DEFAULT_FIXED_SECONDS = sumParts(FLYOVER_DEFAULT_PART_SECONDS)

function sumParts({ intro, outro, flat, hold }: FlyoverPartSeconds): number {
  return intro + outro + flat + hold
}

/**
 * Splits the video into parts: the four non-travel parts have the given lengths (0 = left out), the travel takes the
 * rest. When that would leave less than the minimum travel, the four fixed parts shrink by the same factor.
 */
export function computeFlyoverSegments(durationMs: number, parts?: Partial<FlyoverPartSeconds>): FlyoverSegments {
  const wanted: FlyoverPartSeconds = {
    ...FLYOVER_DEFAULT_PART_SECONDS,
    ...parts,
  }
  const total = durationMs / 1000
  const fixed = sumParts(wanted)
  const scale = total - fixed >= FLYOVER_MIN_TRAVEL_SECONDS || fixed <= 0
    ? 1
    : Math.max(0, total - FLYOVER_MIN_TRAVEL_SECONDS) / fixed
  // Counted back from the end, so that parts left out leave the travel ending exactly on the last frame.
  const flatTransitionEnd = durationMs - (wanted.hold * scale * 1000)
  const outroEnd = flatTransitionEnd - (wanted.flat * scale * 1000)
  return {
    introEnd: wanted.intro * scale * 1000,
    travelEnd: outroEnd - (wanted.outro * scale * 1000),
    outroEnd,
    flatTransitionEnd,
    holdEnd: durationMs,
  }
}

/**
 * When the overlays turn from the live values into the closing ones. With an outro it is exactly the outro. Without one
 * the swap happens early in whatever follows the travel, or, when nothing does, over the last moments of the travel.
 */
export function getClosingWindow({ travelEnd, outroEnd, holdEnd }: FlyoverSegments): FlyoverClosingWindow {
  if (outroEnd > travelEnd) {
    return {
      startMs: travelEnd,
      endMs: outroEnd,
      settledMs: holdEnd,
    }
  }
  const tail = holdEnd - travelEnd
  const rest = FLYOVER_CLOSING_REST_SECONDS * 1000
  if (tail > 0) {
    return {
      startMs: travelEnd,
      endMs: travelEnd + Math.min(FLYOVER_CLOSING_MAX_SECONDS * 1000, tail / 2),
      settledMs: holdEnd - Math.min(rest, tail / 4),
    }
  }
  return {
    startMs: Math.max(0, holdEnd - (FLYOVER_CLOSING_TAIL_SECONDS * 1000)),
    endMs: Math.max(0, holdEnd - rest),
    settledMs: Math.max(0, holdEnd - rest),
  }
}

/** Default video length for a route of `distanceKm`, rounded to whole seconds and kept in the allowed range. */
export function getFlyoverDefaultDurationMs(distanceKm: number): number {
  const km = Number.isFinite(distanceKm) ? Math.max(0, distanceKm) : 0
  const seconds = Math.round(DEFAULT_FIXED_SECONDS + (km * FLYOVER_SECONDS_PER_KM))
  return Math.min(FLYOVER_DURATION_SECONDS.max, Math.max(FLYOVER_DURATION_SECONDS.min, seconds)) * 1000
}
