/**
 * Suggested places for custom camera views: the 100 Peaks summits the route reaches and its highest point. Pure rules;
 * names and translations are left to the UI (`peakId` points into `Taiwan100MountainPeak`).
 */
import { Taiwan100MountainPeak } from '@/constants/peaks'
import { cameraViewRegion, type CameraViewValues } from '@/lib/shareVideo/flyover/cameraViews'
import { createLocalFrame, lerp, type LocalPoint, smoothGaussian, toLocal } from '@/lib/shareVideo/flyover/geo'
import { createTravelPacing } from '@/lib/shareVideo/flyover/travelPacing'
import type { FlyoverTravelPacing } from '@/lib/shareVideo/types'
import { cameraTravel, NEW_VIEW_HOLD_MS, viewShareAt } from './cameraTimeline'
import { clampDurationMs, resolveTrailTravelPacing, type TrailStoryTimelineParts } from './settings'
import type { ShareRenderData } from '../shareImage/types'

export type PeakId = keyof typeof Taiwan100MountainPeak

export const SUGGESTION_LIMITS = {
  /** The route reaches a summit when it passes this close, horizontally. */
  peakRadiusM: 100,
  /** The highest point is only worth a look with this much height difference... */
  minReliefM: 150,
  /** ...that is also at least this share of the route's length. */
  minReliefRatio: 0.01,
  /** A highest point this close to a suggested summit is that summit. */
  samePlaceM: 300,
  /** Nothing is suggested in this first share of the route, next to the opening shot. */
  skippedStartShare: 0.05,
  maxCount: 3,
} as const

export const SUGGESTED_VIEW: Readonly<CameraViewValues> = {
  bearingOffsetDeg: 0,
  pitchDeg: 65,
  distanceRatio: 1.5,
}

/** Visits of one place that are less than this far apart along the route are one visit (GPS jitter, a rest). */
const SAME_VISIT_GAP_M = 300
/** The arrival is the first point this close to the best one of the visit, so jitter during a rest does not delay it. */
const ARRIVAL_DISTANCE_TOLERANCE_M = 10
const ARRIVAL_ALTITUDE_TOLERANCE_M = 2
/** A later visit of the highest place counts as reaching the top only this close to the maximum. */
const SUMMIT_ALTITUDE_TOLERANCE_M = 20

const ALTITUDE_STEP_M = 5
const ALTITUDE_MAX_SAMPLES = 4000
const ALTITUDE_SIGMA_M = 30
/** Points on each side of the median that drops single-point spikes before the smoothing. */
const MEDIAN_RADIUS = 2

interface Place {
  /** Meters walked from the start. */
  routeDistanceM: number;
  /** The same as a share (0..1) of the route. */
  routeProgress: number;
  elevationM: number;
}

type Found = Place & ({ kind: 'peak'; peakId: PeakId; } | { kind: 'highest'; })

export type CameraSuggestion = Found & {
  /** When the video gets to the place: where to mark it. */
  reachedMs: number;
  /** When a new view would arrive, in video time: earlier than `reachedMs` near the end, to leave room for the view. */
  arrivalMs: number;
  /** The same as a share of the travel time, as views store it. */
  arrivalShare: number;
  view: CameraViewValues;
}

export interface CameraSuggestionParams {
  data: ShareRenderData;
  durationMs: number;
  timelineParts: TrailStoryTimelineParts;
  travelPacing: FlyoverTravelPacing;
}

interface Track {
  points: LocalPoint[];
  /** Meters walked up to every point. */
  distance: number[];
  totalM: number;
  toPoint: (lat: number, lng: number) => LocalPoint;
}

/** A moment of the route next to a place: `value` is higher the better it shows the place. */
interface Sample {
  routeDistanceM: number;
  value: number;
}

interface Candidate {
  /** Where the suggested place is on the ground. */
  location: LocalPoint;
  found: Found;
}

const gap = (a: LocalPoint, b: LocalPoint) => Math.hypot(a.x - b.x, a.y - b.y)

/** The same local meters as the camera route and the pacing, so a distance here is the same place there. */
function createTrack(data: ShareRenderData): Track | null {
  const { trackPoints } = data
  if (trackPoints.length < 2) {
    return null
  }
  const lats = trackPoints.map(p => p.lat)
  const lngs = trackPoints.map(p => p.lng)
  const frame = createLocalFrame((Math.min(...lats) + Math.max(...lats)) / 2, (Math.min(...lngs) + Math.max(...lngs)) / 2)
  const points = trackPoints.map(p => toLocal(p.lat, p.lng, frame))
  const distance = [0]
  for (let i = 1; i < points.length; i++) {
    distance.push(distance[i - 1] + gap(points[i - 1], points[i]))
  }
  const totalM = distance[distance.length - 1]
  return totalM > 0
    ? {
      points,
      distance,
      totalM,
      toPoint: (lat, lng) => toLocal(lat, lng, frame),
    }
    : null
}

/** Splits samples (in route order) into the separate visits of a place. */
function splitVisits(samples: readonly Sample[]): Sample[][] {
  const visits: Sample[][] = []
  let previousM = -Infinity
  for (const sample of samples) {
    if (sample.routeDistanceM - previousM > SAME_VISIT_GAP_M) {
      visits.push([])
    }
    visits[visits.length - 1].push(sample)
    previousM = sample.routeDistanceM
  }
  return visits
}

const bestValue = (visit: readonly Sample[]) => visit.reduce((best, s) => Math.max(best, s.value), -Infinity)

/** When the visit gets to the place. */
function arrivalOf(visit: readonly Sample[], tolerance: number): Sample {
  const best = bestValue(visit)
  return visit.find(s => s.value >= best - tolerance)!
}

/** The moments the route is within the radius of `summit`, segment by segment (a summit can lie between two points). */
function samplesNear(track: Track, summit: LocalPoint): Sample[] {
  const { points, distance } = track
  const samples: Sample[] = []
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1]
    const dx = points[i].x - from.x
    const dy = points[i].y - from.y
    const squared = (dx * dx) + (dy * dy)
    const t = squared > 0 ? Math.min(1, Math.max(0, (((summit.x - from.x) * dx) + ((summit.y - from.y) * dy)) / squared)) : 0
    const away = Math.hypot(from.x + (dx * t) - summit.x, from.y + (dy * t) - summit.y)
    if (away <= SUGGESTION_LIMITS.peakRadiusM) {
      samples.push({
        routeDistanceM: lerp(distance[i - 1], distance[i], t),
        value: -away,
      })
    }
  }
  return samples
}

function peakCandidates(track: Track): Candidate[] {
  const startM = track.totalM * SUGGESTION_LIMITS.skippedStartShare
  return (Object.keys(Taiwan100MountainPeak) as PeakId[]).flatMap((peakId): Candidate[] => {
    const { coordinate, elevation } = Taiwan100MountainPeak[peakId]
    const summit = track.toPoint(coordinate.lat, coordinate.lng)
    const arrival = splitVisits(samplesNear(track, summit))
      .map(visit => arrivalOf(visit, ARRIVAL_DISTANCE_TOLERANCE_M))
      .find(s => s.routeDistanceM >= startM)
    return arrival
      ? [{
        location: summit,
        found: {
          kind: 'peak',
          peakId,
          elevationM: elevation,
          routeDistanceM: arrival.routeDistanceM,
          routeProgress: arrival.routeDistanceM / track.totalM,
        },
      }]
      : []
  })
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

/** Smoothed altitude and position, evenly spaced along the route; null without altitude data. */
function altitudeProfile(track: Track, data: ShareRenderData) {
  const known = track.distance.flatMap((at, i) => {
    const altitudeM = data.timeline?.[i]?.altitudeM
    return typeof altitudeM === 'number' && Number.isFinite(altitudeM)
      ? [{
        at,
        altitudeM,
      }]
      : []
  })
  if (known.length < 2) {
    return null
  }
  const despiked = known.map((_, i) => median(known.slice(Math.max(0, i - MEDIAN_RADIUS), i + MEDIAN_RADIUS + 1).map(k => k.altitudeM)))

  const count = Math.min(ALTITUDE_MAX_SAMPLES, Math.ceil(track.totalM / ALTITUDE_STEP_M) + 1)
  const stepM = track.totalM / (count - 1)
  let k = 0
  let p = 0
  const distance: number[] = []
  const points: LocalPoint[] = []
  const raw: number[] = []
  for (let i = 0; i < count; i++) {
    const at = i * stepM
    while (k < known.length - 2 && known[k + 1].at < at) {
      k++
    }
    while (p < track.points.length - 2 && track.distance[p + 1] < at) {
      p++
    }
    const span = known[k + 1].at - known[k].at
    const f = span > 0 ? Math.min(1, Math.max(0, (at - known[k].at) / span)) : 0
    raw.push(lerp(despiked[k], despiked[k + 1], f))
    const segment = track.distance[p + 1] - track.distance[p]
    const g = segment > 0 ? Math.min(1, Math.max(0, (at - track.distance[p]) / segment)) : 0
    points.push({
      x: lerp(track.points[p].x, track.points[p + 1].x, g),
      y: lerp(track.points[p].y, track.points[p + 1].y, g),
    })
    distance.push(at)
  }
  return {
    distance,
    points,
    altitudes: smoothGaussian(raw, ALTITUDE_SIGMA_M / stepM),
  }
}

function highestCandidate(track: Track, data: ShareRenderData): Candidate | null {
  const profile = altitudeProfile(track, data)
  if (!profile) {
    return null
  }
  const { distance, points, altitudes } = profile
  let top = 0
  let lowestM = Infinity
  altitudes.forEach((altitudeM, i) => {
    top = altitudeM > altitudes[top] ? i : top
    lowestM = Math.min(lowestM, altitudeM)
  })
  const reliefM = altitudes[top] - lowestM
  if (reliefM < SUGGESTION_LIMITS.minReliefM || reliefM < track.totalM * SUGGESTION_LIMITS.minReliefRatio) {
    return null
  }
  // A there-and-back or a loop may get to the top more than once. The visit that reads highest counts, as the altitude
  // profile shows it; the first one when they read the same.
  const samples = points.flatMap((point, i) => (gap(point, points[top]) <= SUGGESTION_LIMITS.peakRadiusM
    ? [{
      routeDistanceM: distance[i],
      value: altitudes[i],
    }]
    : []))
  const startM = track.totalM * SUGGESTION_LIMITS.skippedStartShare
  const visits = splitVisits(samples)
    .filter(visit => bestValue(visit) >= altitudes[top] - SUMMIT_ALTITUDE_TOLERANCE_M)
    .map(visit => ({
      bestM: bestValue(visit),
      arrival: arrivalOf(visit, ARRIVAL_ALTITUDE_TOLERANCE_M),
    }))
    .filter(visit => visit.arrival.routeDistanceM >= startM)
  const highestM = Math.max(...visits.map(visit => visit.bestM))
  const arrival = visits.find(visit => visit.bestM >= highestM - ARRIVAL_ALTITUDE_TOLERANCE_M)?.arrival
  if (!arrival) {
    return null
  }
  return {
    location: points[distance.indexOf(arrival.routeDistanceM)],
    found: {
      kind: 'highest',
      elevationM: arrival.value,
      routeDistanceM: arrival.routeDistanceM,
      routeProgress: arrival.routeDistanceM / track.totalM,
    },
  }
}

/**
 * At most `SUGGESTION_LIMITS.maxCount` suggestions, in the order the video gets to them: the highest summits, then the
 * highest point when there is a place left.
 */
export function suggestCameraViews({ data, durationMs, timelineParts, travelPacing }: CameraSuggestionParams): CameraSuggestion[] {
  const track = createTrack(data)
  if (!track) {
    return []
  }
  const peaks = peakCandidates(track)
  const highest = highestCandidate(track, data)
  const isPeak = highest !== null && peaks.some(peak => gap(peak.location, highest.location) <= SUGGESTION_LIMITS.samePlaceM)
  // Summits come first: the highest point only takes a place they leave free.
  const summits = [...peaks]
    .sort((a, b) => b.found.elevationM - a.found.elevationM)
    .slice(0, SUGGESTION_LIMITS.maxCount)
  const hasRoom = summits.length < SUGGESTION_LIMITS.maxCount
  const picked = (highest && !isPeak && hasRoom ? [...summits, highest] : summits)
    .sort((a, b) => a.found.routeDistanceM - b.found.routeDistanceM)

  const travel = cameraTravel(clampDurationMs(durationMs), timelineParts)
  const region = cameraViewRegion(travel)
  // A new view needs its whole length before the region ends, also when the summit is the end of the route.
  const latestMs = Math.max(region.startMs, region.endMs - NEW_VIEW_HOLD_MS)
  const pacing = createTravelPacing(data, resolveTrailTravelPacing(travelPacing, data))
  return picked.map(({ found }) => {
    const reachedMs = travel.startMs + (pacing.tauAt(found.routeProgress) * (travel.endMs - travel.startMs))
    const arrivalMs = Math.min(latestMs, Math.max(region.startMs, reachedMs))
    return {
      ...found,
      reachedMs,
      arrivalMs,
      arrivalShare: viewShareAt(arrivalMs, travel),
      view: { ...SUGGESTED_VIEW },
    }
  })
}
