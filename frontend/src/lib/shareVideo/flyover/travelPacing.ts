import { travelProgress } from './flyoverCamera'
import { createLocalFrame, lerp, toLocal } from './geo'
import type { ShareRenderData } from '../../shareImage/types'
import type { PathSegmentPosition } from '../pathProgress'
import { clamp01 } from '../timeline'
import type { FlyoverTravelPacing } from '../types'

/**
 * A stretch recorded faster than this multiple of the average speed (a paused watch carried away, a GPS jump) is given
 * that speed's time instead, so the moving point and the camera never teleport.
 */
export const TRAVEL_TIME_MAX_SPEED_RATIO = 10

export interface TravelPacing {
  /** The pacing in effect: 'time' falls back to 'distance' when the activity has no usable times. */
  mode: FlyoverTravelPacing;
  /** Share (0..1) of the route flown after `tau` (0..1) of the travel time, with the speed ramps at both ends. */
  progressAt: (tau: number) => number;
  /** The reverse: when (0..1 of the travel time) `progress` (0..1) is first reached, i.e. the start of a stop there. */
  tauAt: (progress: number) => number;
  /**
   * Track segment at that moment, following the activity clock: it keeps moving on through a stop, where the progress
   * stands still. Null when pacing by distance (the segment then follows from the progress).
   */
  positionAt: (tau: number) => PathSegmentPosition | null;
}

interface ClockedTrack {
  /** Meters walked up to every track point. */
  distance: number[];
  /** Activity seconds from the first point to every track point; never decreasing. */
  clock: number[];
}

/** Float noise of the interpolated distances, so that a stop still counts as reached. */
const PROGRESS_EPSILON = 1e-9

/** The first `tau` where the never decreasing `progressAt` gets to `progress`, by bisection. */
function firstTauAt(progressAt: (tau: number) => number, progress: number): number {
  const target = clamp01(progress) - PROGRESS_EPSILON
  if (progressAt(0) >= target) {
    return 0
  }
  let before = 0
  let reached = 1
  for (let i = 0; i < 40; i++) {
    const middle = (before + reached) / 2
    if (progressAt(middle) >= target) {
      reached = middle
    } else {
      before = middle
    }
  }
  return reached
}

/** Times of the points without one, spread by distance between the known neighbors (flat before / after them). */
function fillTimes(times: readonly (number | null)[], distance: readonly number[]): number[] | null {
  const known = times.flatMap((time, i) => (time !== null && Number.isFinite(time) ? [i] : []))
  if (known.length < 2) {
    return null
  }
  let next = 0
  let latest = -Infinity
  return times.map((_, i) => {
    while (next < known.length - 1 && known[next] < i) {
      next++
    }
    const to = known[next]
    const from = known[Math.max(0, to > i ? next - 1 : next)]
    const span = distance[to] - distance[from]
    const share = span > 0 ? clamp01((distance[i] - distance[from]) / span) : 0
    latest = Math.max(latest, lerp(times[from] as number, times[to] as number, share))
    return latest
  })
}

function clockTrack(data: Pick<ShareRenderData, 'trackPoints' | 'timeline'>): ClockedTrack | null {
  const { trackPoints, timeline } = data
  if (trackPoints.length < 2 || timeline?.length !== trackPoints.length) {
    return null
  }
  // The same local meters as the camera route, so a share of this distance is the same place there.
  const lats = trackPoints.map(p => p.lat)
  const lngs = trackPoints.map(p => p.lng)
  const frame = createLocalFrame((Math.min(...lats) + Math.max(...lats)) / 2, (Math.min(...lngs) + Math.max(...lngs)) / 2)
  const local = trackPoints.map(p => toLocal(p.lat, p.lng, frame))
  const distance = [0]
  for (let i = 1; i < local.length; i++) {
    distance.push(distance[i - 1] + Math.hypot(local[i].x - local[i - 1].x, local[i].y - local[i - 1].y))
  }
  const total = distance[distance.length - 1]
  const times = fillTimes(timeline.map(p => p.elapsedSec), distance)
  const duration = times ? times[times.length - 1] - times[0] : 0
  if (!times || total <= 0 || duration <= 0) {
    return null
  }
  const maxSpeed = (total / duration) * TRAVEL_TIME_MAX_SPEED_RATIO
  const clock = [0]
  for (let i = 1; i < times.length; i++) {
    clock.push(clock[i - 1] + Math.max(times[i] - times[i - 1], (distance[i] - distance[i - 1]) / maxSpeed))
  }
  return {
    distance,
    clock,
  }
}

/** Whether the activity records enough times to pace the travel by them. */
export function hasTravelTimes(data: Pick<ShareRenderData, 'trackPoints' | 'timeline'>): boolean {
  return clockTrack(data) !== null
}

/**
 * How the moving point advances over the travel: the one mapping shared by the camera, the overlays and the playbar.
 * By time, the share of the travel elapsed is the share of the activity's time; the ramps apply to that time.
 */
export function createTravelPacing(
  data: Pick<ShareRenderData, 'trackPoints' | 'timeline'>,
  mode: FlyoverTravelPacing = 'distance',
): TravelPacing {
  const track = mode === 'time' ? clockTrack(data) : null
  if (!track) {
    return {
      mode: 'distance',
      progressAt: tau => travelProgress(tau),
      tauAt: progress => firstTauAt(travelProgress, progress),
      positionAt: () => null,
    }
  }
  const { distance, clock } = track
  const last = clock.length - 1

  function locate(tau: number): PathSegmentPosition {
    const at = travelProgress(tau) * clock[last]
    // First point at or after `at`.
    let lo = 1
    let hi = last
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (clock[mid] >= at) {
        hi = mid
      } else {
        lo = mid + 1
      }
    }
    const span = clock[lo] - clock[lo - 1]
    return {
      index: lo - 1,
      local: span > 0 ? clamp01((at - clock[lo - 1]) / span) : 0,
    }
  }

  function progressAt(tau: number): number {
    if (tau >= 1) {
      return 1
    }
    const { index, local } = locate(tau)
    return lerp(distance[index], distance[index + 1], local) / distance[last]
  }

  return {
    mode,
    progressAt,
    tauAt: progress => firstTauAt(progressAt, progress),
    positionAt: locate,
  }
}
