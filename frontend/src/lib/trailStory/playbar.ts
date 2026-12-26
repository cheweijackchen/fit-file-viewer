import type { ShareRenderData } from '@/lib/shareImage/types'
import { computeFlyoverSegments } from '@/lib/shareVideo/flyover/flyoverTimeline'
import { createLocalFrame, toLocal } from '@/lib/shareVideo/flyover/geo'
import { createTravelPacing } from '@/lib/shareVideo/flyover/travelPacing'
import type { FlyoverPartSeconds, FlyoverTravelPacing } from '@/lib/shareVideo/types'
import { clampDurationMs } from './settings'

export type PlaybarSectionId = 'intro' | 'travel' | 'outro' | 'flat' | 'hold' | 'ending'

export interface PlaybarSection {
  id: PlaybarSectionId;
  startMs: number;
  endMs: number;
  /** Width as a share (0..1) of the whole bar. */
  ratio: number;
}

export interface ElevationProfilePoint {
  /** Horizontal position (0..1) inside the travel section; linear in video time. */
  ratio: number;
  timeMs: number;
  elevationM: number;
  /** Height (0..1) between `minM` and `maxM`; 0.5 for a perfectly level route. */
  level: number;
}

export interface TrailElevationProfile {
  points: ElevationProfilePoint[];
  minM: number;
  maxM: number;
}

export const DEFAULT_PROFILE_POINTS = 120

/**
 * The bar's parts, from the engine's own timeline, without the ones left out; `compact` merges everything after the
 * travel into "ending".
 */
export function computePlaybarSections(
  durationMs: number,
  { compact = false, parts }: { compact?: boolean; parts?: Partial<FlyoverPartSeconds>; } = {},
): PlaybarSection[] {
  const total = clampDurationMs(durationMs)
  const s = computeFlyoverSegments(total, parts)
  const ends: [PlaybarSectionId, number][] = compact
    ? [['intro', s.introEnd], ['travel', s.travelEnd], ['ending', total]]
    : [['intro', s.introEnd], ['travel', s.travelEnd], ['outro', s.outroEnd], ['flat', s.flatTransitionEnd], ['hold', total]]
  return ends.map(([id, endMs], i) => {
    const startMs = i === 0 ? 0 : ends[i - 1][1]
    return {
      id,
      startMs,
      endMs,
      ratio: (endMs - startMs) / total,
    }
  }).filter(section => section.endMs > section.startMs)
}

/**
 * Elevation over the travel part, sampled evenly in video time (so it includes the engine's speed ramps and pacing).
 * Null when the route has no altitude data.
 */
export function computeElevationProfile(
  data: ShareRenderData,
  durationMs: number,
  pointCount = DEFAULT_PROFILE_POINTS,
  { parts, travelPacing }: { parts?: Partial<FlyoverPartSeconds>; travelPacing?: FlyoverTravelPacing; } = {},
): TrailElevationProfile | null {
  const { trackPoints, timeline } = data
  if (trackPoints.length < 2 || !timeline) {
    return null
  }
  // Same local-meter distance as the camera route, so a distance here is the same place there.
  const lats = trackPoints.map(p => p.lat)
  const lngs = trackPoints.map(p => p.lng)
  const frame = createLocalFrame(
    (Math.min(...lats) + Math.max(...lats)) / 2,
    (Math.min(...lngs) + Math.max(...lngs)) / 2,
  )
  const local = trackPoints.map(p => toLocal(p.lat, p.lng, frame))
  let distance = 0
  const known: { distance: number; altitudeM: number; }[] = []
  local.forEach((point, i) => {
    if (i > 0) {
      distance += Math.hypot(point.x - local[i - 1].x, point.y - local[i - 1].y)
    }
    const altitudeM = timeline[i]?.altitudeM
    if (typeof altitudeM === 'number' && Number.isFinite(altitudeM)) {
      known.push({
        distance,
        altitudeM,
      })
    }
  })
  if (known.length < 2) {
    return null
  }

  const total = clampDurationMs(durationMs)
  const { introEnd, travelEnd } = computeFlyoverSegments(total, parts)
  const pacing = createTravelPacing(data, travelPacing)
  const count = Math.max(2, Math.floor(pointCount))
  let cursor = 0
  const samples = Array.from({ length: count }, (_, i) => {
    const ratio = i / (count - 1)
    const at = pacing.progressAt(ratio) * distance
    while (cursor < known.length - 2 && known[cursor + 1].distance < at) {
      cursor++
    }
    const from = known[cursor]
    const to = known[cursor + 1]
    const span = to.distance - from.distance
    const f = span > 0 ? Math.min(1, Math.max(0, (at - from.distance) / span)) : 0
    return {
      ratio,
      timeMs: introEnd + (ratio * (travelEnd - introEnd)),
      elevationM: from.altitudeM + ((to.altitudeM - from.altitudeM) * f),
    }
  })
  const elevations = samples.map(p => p.elevationM)
  const minM = Math.min(...elevations)
  const maxM = Math.max(...elevations)
  return {
    minM,
    maxM,
    points: samples.map(p => ({
      ...p,
      level: maxM > minM ? (p.elevationM - minM) / (maxM - minM) : 0.5,
    })),
  }
}
