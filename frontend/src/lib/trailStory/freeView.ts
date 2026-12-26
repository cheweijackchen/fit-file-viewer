import { MAP_VERTICAL_FOV_RAD } from '@/lib/shareVideo/flyover/constants'
import type { StageView } from '@/lib/shareVideo/types'

export const MIN_VIEW_DISTANCE_M = 150
export const MAX_VIEW_PITCH_DEG = 75
const MIN_MAX_DISTANCE_M = 20_000
/**
 * Unlocked, the target stays this far from the poles: a tilted camera sits up to its distance beyond the target, and the
 * map rejects a latitude past 90.
 */
const UNLOCKED_MAX_LAT = 70
const UNLOCKED_MAX_DISTANCE_M = 2_000_000
const MAX_DISTANCE_PER_ROUTE_SPAN = 8
/** How far past the route's bounding box the view target may go: this share of the box, at least this much. */
const PAN_MARGIN_RATIO = 1
const PAN_MARGIN_MIN_M = 5000
/** Rays closer to the horizon than this are bent down, so a drag near the top of the screen stays finite. */
const MIN_RAY_DESCENT = 0.15
const METERS_PER_DEG_LAT = (Math.PI / 180) * 6_371_008.8
const DEG = Math.PI / 180

export interface ViewLimits {
  west: number;
  east: number;
  south: number;
  north: number;
  maxDistanceM: number;
}

/** CSS pixels from the center of the video frame (= the camera's principal point); y points down. */
export interface ScreenPoint {
  x: number;
  y: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function computeViewLimits(points: readonly { lat: number; lng: number; }[]): ViewLimits {
  let west = Infinity
  let east = -Infinity
  let south = Infinity
  let north = -Infinity
  for (const { lat, lng } of points) {
    west = Math.min(west, lng)
    east = Math.max(east, lng)
    south = Math.min(south, lat)
    north = Math.max(north, lat)
  }
  const metersPerDegLng = METERS_PER_DEG_LAT * Math.cos(((south + north) / 2) * DEG)
  const width = (east - west) * metersPerDegLng
  const height = (north - south) * METERS_PER_DEG_LAT
  const marginX = Math.max(PAN_MARGIN_MIN_M, width * PAN_MARGIN_RATIO) / metersPerDegLng
  const marginY = Math.max(PAN_MARGIN_MIN_M, height * PAN_MARGIN_RATIO) / METERS_PER_DEG_LAT
  return {
    west: west - marginX,
    east: east + marginX,
    south: south - marginY,
    north: north + marginY,
    maxDistanceM: Math.max(MIN_MAX_DISTANCE_M, Math.hypot(width, height) * MAX_DISTANCE_PER_ROUTE_SPAN),
  }
}

/** Whether the view looks at a point inside the limits, from no farther than they allow. */
export function isWithinViewLimits({ target, distanceM }: StageView, limits: ViewLimits) {
  return target.lat >= limits.south && target.lat <= limits.north
    && target.lng >= limits.west && target.lng <= limits.east
    && distanceM <= limits.maxDistanceM
}

/**
 * The range lifted: routes can be anywhere, so nearly the whole world. Never tighter than the route's own `locked`
 * limits; a route close to a pole gets less zoom instead, so the camera stays short of it.
 */
export function unlockedViewLimits(locked: ViewLimits): ViewLimits {
  const south = Math.min(-UNLOCKED_MAX_LAT, locked.south)
  const north = Math.max(UNLOCKED_MAX_LAT, locked.north)
  const toPoleM = (89 - Math.max(-south, north)) * METERS_PER_DEG_LAT
  return {
    west: Math.min(-180, locked.west),
    east: Math.max(180, locked.east),
    south,
    north,
    maxDistanceM: Math.max(locked.maxDistanceM, Math.min(UNLOCKED_MAX_DISTANCE_M, toPoleM)),
  }
}

/** The camera's focal length in CSS pixels: the video's field of view spans the frame height. */
export function focalLengthPx(frameHeight: number) {
  return frameHeight / (2 * Math.tan(MAP_VERTICAL_FOV_RAD / 2))
}

/** Where the ray through `point` meets flat ground, in meters right of / beyond the view target. */
function groundAt(point: ScreenPoint, view: StageView, focalPx: number) {
  const orbit = view.pitchDeg * DEG
  const look = (view.pitchDeg + view.aimOffsetDeg) * DEG
  const u = point.x / focalPx
  const v = point.y / focalPx
  const descent = Math.max(MIN_RAY_DESCENT, Math.cos(look) + (v * Math.sin(look)))
  const t = (view.distanceM * Math.cos(orbit)) / descent
  return {
    across: t * u,
    along: (t * (Math.sin(look) - (v * Math.cos(look)))) - (view.distanceM * Math.sin(orbit)),
  }
}

/** Drags the ground under `from` to `to`. */
export function panView(view: StageView, from: ScreenPoint, to: ScreenPoint, focalPx: number, limits: ViewLimits): StageView {
  if (focalPx <= 0) {
    return view
  }
  const before = groundAt(from, view, focalPx)
  const after = groundAt(to, view, focalPx)
  const across = before.across - after.across
  const along = before.along - after.along
  const sin = Math.sin(view.bearingDeg * DEG)
  const cos = Math.cos(view.bearingDeg * DEG)
  const east = (across * cos) + (along * sin)
  const north = (along * cos) - (across * sin)
  const { lat, lng } = view.target
  return {
    ...view,
    target: {
      lat: clamp(lat + (north / METERS_PER_DEG_LAT), limits.south, limits.north),
      lng: clamp(lng + (east / (METERS_PER_DEG_LAT * Math.cos(lat * DEG))), limits.west, limits.east),
    },
  }
}

/** `factor` < 1 moves closer. */
export function zoomView(view: StageView, factor: number, limits: ViewLimits): StageView {
  if (!Number.isFinite(factor) || factor <= 0) {
    return view
  }
  return {
    ...view,
    distanceM: clamp(view.distanceM * factor, MIN_VIEW_DISTANCE_M, limits.maxDistanceM),
  }
}

export function rotateView(view: StageView, bearingDeltaDeg: number, pitchDeltaDeg = 0): StageView {
  return {
    ...view,
    bearingDeg: (((view.bearingDeg + bearingDeltaDeg) % 360) + 360) % 360,
    pitchDeg: clamp(view.pitchDeg + pitchDeltaDeg, 0, MAX_VIEW_PITCH_DEG),
  }
}
