/**
 * Custom camera views: moments of the travel where the camera leaves the automatic shot for an orbit the user picked.
 * These are the pure rules (where the views sit on the video's timeline, when the camera turns to and from them, and how
 * the two cameras mix); flyoverCamera applies them over the automatic camera.
 */
import { lerp, lerpLog, normalizeDegrees } from './geo'
import { clamp01 } from '../timeline'
import type { FlyoverCameraMode } from '../types'

export const CAMERA_VIEW_HOLD_MS = {
  min: 500,
  max: 20_000,
} as const
/** Two views are at least this far apart. */
export const CAMERA_VIEW_MIN_GAP_MS = 1000
/** The turn from the automatic camera to a view, and back. Views closer than two of these turn straight to each other. */
export const CAMERA_VIEW_TRANSITION_MS = 3000
/** Kept free at both ends of the travel (a quarter of it each when the travel is shorter than four of these). */
export const CAMERA_VIEW_EDGE_MS = 1000
export const CAMERA_VIEW_PITCH_MAX_DEG = 75
/** Closer than this share of the follow distance the camera sinks into the terrain around the smoothed look-at point. */
export const CAMERA_VIEW_MIN_DISTANCE_RATIO = 0.6
export const CAMERA_VIEW_MIN_DISTANCE_M = 150

/** Float noise allowed when times that came from shares are compared. */
const EPSILON_MS = 1e-6

/** What a view looks like, relative to the automatic camera so that it survives changes of length and distance. */
export interface CameraViewValues {
  /** Difference from the route's heading, -180 to 180. */
  bearingOffsetDeg: number;
  /** Degrees from straight down, 0 to `CAMERA_VIEW_PITCH_MAX_DEG`. */
  pitchDeg: number;
  /** Multiple of the follow distance. */
  distanceRatio: number;
}

export interface FlyoverCameraView extends CameraViewValues {
  id: string;
  /** When the camera has arrived at the view, as a share (0..1) of the travel time. */
  arrivalShare: number;
  /** How long it stays there. */
  holdMs: number;
}

/** A view on the video's timeline: it is shown from `startMs` to `endMs`. */
export interface PlacedCameraView extends FlyoverCameraView {
  startMs: number;
  endMs: number;
}

export interface CameraViewLayout {
  /** The views the video shows, in time order. */
  placed: PlacedCameraView[];
  /** Views there is no room for at this video length: not shown, to be kept by the caller. */
  unplaced: FlyoverCameraView[];
}

export interface TimeRange {
  startMs: number;
  endMs: number;
}

export interface CameraViewRamp {
  /** When the turn to the view starts. */
  inStartMs: number;
  /** When the camera is done with the view: back on the automatic shot, or arrived at the next view. */
  outEndMs: number;
  /** Turns straight from the previous view. */
  direct: boolean;
}

export type CameraViewSample =
  | { kind: 'hold'; view: PlacedCameraView; }
  | { kind: 'in' | 'out'; view: PlacedCameraView; weight: number; }
  | { kind: 'turn'; from: PlacedCameraView; to: PlacedCameraView; weight: number; }

export interface CameraOrbit {
  bearingDeg: number;
  pitchDeg: number;
  distanceM: number;
}

/** The overhead camera stays straight down: it takes no custom views. */
export function viewsForMode(views: readonly FlyoverCameraView[], cameraMode: FlyoverCameraMode | undefined): readonly FlyoverCameraView[] {
  return cameraMode === 'overhead' ? [] : views
}

/** The part of the travel views may be placed in. */
export function cameraViewRegion(travel: TimeRange): TimeRange {
  const margin = Math.min(CAMERA_VIEW_EDGE_MS, (travel.endMs - travel.startMs) / 4)
  return {
    startMs: travel.startMs + margin,
    endMs: travel.endMs - margin,
  }
}

/**
 * Puts the views on the timeline in time order. A view that would overlap the one before it (or the end of the region)
 * is moved and, at the end, shortened; the stored view is not changed.
 */
export function placeCameraViews(views: readonly FlyoverCameraView[], travel: TimeRange): CameraViewLayout {
  const region = cameraViewRegion(travel)
  const latestStartMs = region.endMs - CAMERA_VIEW_HOLD_MS.min
  const placed: PlacedCameraView[] = []
  const unplaced: FlyoverCameraView[] = []
  let cursor = region.startMs
  for (const view of [...views].sort((a, b) => a.arrivalShare - b.arrivalShare)) {
    const wanted = travel.startMs + (view.arrivalShare * (travel.endMs - travel.startMs))
    const startMs = Math.max(cursor, Math.min(wanted, latestStartMs))
    if (startMs > latestStartMs + EPSILON_MS) {
      unplaced.push(view)
      continue
    }
    const holdMs = Math.min(CAMERA_VIEW_HOLD_MS.max, Math.max(CAMERA_VIEW_HOLD_MS.min, view.holdMs))
    const endMs = Math.min(region.endMs, startMs + holdMs)
    placed.push({
      ...view,
      startMs,
      endMs,
    })
    cursor = endMs + CAMERA_VIEW_MIN_GAP_MS
  }
  return {
    placed,
    unplaced,
  }
}

/** The turns around every placed view; they never leave the travel. */
export function cameraViewRamps(placed: readonly PlacedCameraView[], travel: TimeRange): CameraViewRamp[] {
  const isDirect = (from: PlacedCameraView, to: PlacedCameraView) => to.startMs - from.endMs < (CAMERA_VIEW_TRANSITION_MS * 2) - EPSILON_MS
  return placed.map((view, i) => {
    const previous = placed[i - 1]
    const next = placed[i + 1]
    const direct = previous !== undefined && isDirect(previous, view)
    return {
      direct,
      inStartMs: direct ? previous.endMs : Math.max(travel.startMs, view.startMs - CAMERA_VIEW_TRANSITION_MS),
      outEndMs: next && isDirect(view, next) ? next.startMs : Math.min(travel.endMs, view.endMs + CAMERA_VIEW_TRANSITION_MS),
    }
  })
}

function smoothstep(x: number): number {
  const t = clamp01(x)
  return t * t * (3 - (2 * t))
}

/** What the views ask of the camera at `tMs`; null = the automatic camera alone. */
export function sampleCameraViews(placed: readonly PlacedCameraView[], ramps: readonly CameraViewRamp[], tMs: number): CameraViewSample | null {
  for (let i = 0; i < placed.length; i++) {
    const view = placed[i]
    const { inStartMs, outEndMs, direct } = ramps[i]
    if (tMs >= view.startMs && tMs <= view.endMs) {
      return {
        kind: 'hold',
        view,
      }
    }
    if (tMs > inStartMs && tMs < view.startMs) {
      const weight = smoothstep((tMs - inStartMs) / (view.startMs - inStartMs))
      return direct
        ? {
          kind: 'turn',
          from: placed[i - 1],
          to: view,
          weight,
        }
        : {
          kind: 'in',
          view,
          weight,
        }
    }
    if (tMs > view.endMs && tMs < outEndMs && !ramps[i + 1]?.direct) {
      return {
        kind: 'out',
        view,
        weight: 1 - smoothstep((tMs - view.endMs) / (outEndMs - view.endMs)),
      }
    }
  }
  return null
}

/**
 * The same direction as `deg`, in [-180, 180]: the shortest way to turn by it. Exactly half a turn keeps the sign of
 * `deg`, so the side the user picked wins.
 */
export function wrapTurnDeg(deg: number): number {
  const wrapped = normalizeDegrees(deg + 180) - 180
  return wrapped === -180 && deg > 0 ? 180 : wrapped
}

export function cameraViewDistanceM(distanceRatio: number, followDistanceM: number): number {
  return Math.max(CAMERA_VIEW_MIN_DISTANCE_M, followDistanceM * Math.max(CAMERA_VIEW_MIN_DISTANCE_RATIO, distanceRatio))
}

export function clampViewPitchDeg(pitchDeg: number): number {
  return Math.min(CAMERA_VIEW_PITCH_MAX_DEG, Math.max(0, pitchDeg))
}

/**
 * The orbit of `sample` laid over the automatic orbit `base`, whose bearing is the route's heading the views turn with.
 * The way to turn follows from the stored offsets alone, so it can not flip while the route bends.
 */
export function blendCameraViews(sample: CameraViewSample, base: CameraOrbit, followDistanceM: number): CameraOrbit {
  const distanceOf = (view: CameraViewValues) => cameraViewDistanceM(view.distanceRatio, followDistanceM)
  if (sample.kind === 'turn') {
    const { from, to, weight } = sample
    const fromOffset = wrapTurnDeg(from.bearingOffsetDeg)
    const turn = wrapTurnDeg(wrapTurnDeg(to.bearingOffsetDeg) - fromOffset)
    return {
      bearingDeg: normalizeDegrees(base.bearingDeg + fromOffset + (turn * weight)),
      pitchDeg: lerp(clampViewPitchDeg(from.pitchDeg), clampViewPitchDeg(to.pitchDeg), weight),
      distanceM: lerpLog(distanceOf(from), distanceOf(to), weight),
    }
  }
  const { view } = sample
  const weight = sample.kind === 'hold' ? 1 : sample.weight
  return {
    bearingDeg: normalizeDegrees(base.bearingDeg + (wrapTurnDeg(view.bearingOffsetDeg) * weight)),
    pitchDeg: lerp(base.pitchDeg, clampViewPitchDeg(view.pitchDeg), weight),
    distanceM: lerpLog(base.distanceM, distanceOf(view), weight),
  }
}

/**
 * How much of the terrain avoidance of the views applies (0..1). It fades in over the first half of the turn from the
 * automatic camera (and out over the second half of the way back), so the camera never jumps where a turn begins.
 */
export function cameraViewPresence(sample: CameraViewSample): number {
  return sample.kind === 'in' || sample.kind === 'out' ? smoothstep(sample.weight * 2) : 1
}
