import {
  FLYOVER_BEARING_STEP_MS,
  FLYOVER_DEFAULT_CAMERA_DISTANCE,
  FLYOVER_DISTANCE_FACTORS,
  FLYOVER_FOLLOW_DISTANCE,
  FLYOVER_MAX_TURN_DEG_PER_SEC,
  FLYOVER_OUTRO_ORBIT_DEG,
  FLYOVER_FLAT_MARGIN,
  FLYOVER_PANORAMA_MARGIN,
  FLYOVER_PANORAMA_MIN_FOLLOW_RATIO,
  FLYOVER_PITCH,
  FLYOVER_SPEED_RAMP,
  MAP_VERTICAL_FOV_RAD,
} from './constants'
import { computeFlyoverSegments } from './flyoverTimeline'
import { lerp, lerpLog, normalizeDegrees } from './geo'
import { buildFlyoverRoute, type FlyoverGeoPoint, type FlyoverRoute, type FlyoverTrackPoint } from './route'
import { clamp01, easeInOutCubic } from '../timeline'
import type { FlyoverCameraDistance } from '../types'

/** The camera orbits `target` at `distanceM`, looking at it from `pitchDeg` off vertical, facing `bearingDeg`. */
export interface FlyoverCameraState {
  target: FlyoverGeoPoint;
  distanceM: number;
  /** Compass heading the camera faces, [0, 360). */
  bearingDeg: number;
  pitchDeg: number;
}

export interface FlyoverFrame {
  camera: FlyoverCameraState;
  /** Share (0..1) of the route already flown; 0 during the intro, 1 during the outro. */
  progress: number;
}

export interface FlyoverCameraParams {
  durationMs: number;
  cameraDistance?: FlyoverCameraDistance;
  /** Frame width / height (9 / 16 for the share video); decides how far the panorama must pull back. */
  aspect: number;
}

export interface FlyoverCamera {
  durationMs: number;
  totalM: number;
  panoramaDistanceM: number;
  /** Distance of the final top-down shot. */
  flatDistanceM: number;
  followDistanceM: number;
  route: FlyoverRoute;
  /** Pure and deterministic: the same `tMs` always yields the same frame. */
  frameAt: (tMs: number) => FlyoverFrame;
}

const TAN_HALF_V = Math.tan(MAP_VERTICAL_FOV_RAD / 2)
const DEG = Math.PI / 180

export function getFollowDistanceM(totalM: number, cameraDistance: FlyoverCameraDistance): number {
  const { ratio, minM, maxM } = FLYOVER_FOLLOW_DISTANCE
  const standard = Math.min(maxM, Math.max(minM, totalM * ratio))
  return standard * FLYOVER_DISTANCE_FACTORS[cameraDistance]
}

/** Camera distance that frames the whole route (width is normally the limiting side in a portrait frame). */
function distanceToFitRoute(route: FlyoverRoute, bearingDeg: number, pitchDeg: number, aspect: number, margin = FLYOVER_PANORAMA_MARGIN): number {
  const sin = Math.sin(bearingDeg * DEG)
  const cos = Math.cos(bearingDeg * DEG)
  let halfAcross = 0
  let halfAlong = 0
  for (const p of route.samples) {
    // Offsets from the route's bounding-box center (= frame origin), split into screen axes.
    halfAcross = Math.max(halfAcross, Math.abs((p.x * cos) - (p.y * sin)))
    halfAlong = Math.max(halfAlong, Math.abs((p.x * sin) + (p.y * cos)))
  }
  const forWidth = (halfAcross * 2) / (2 * TAN_HALF_V * aspect)
  // A tilted view stretches the ground along the view direction, so less depth fits.
  const forDepth = (halfAlong * 2 * Math.cos(pitchDeg * DEG)) / (2 * TAN_HALF_V)
  return Math.max(forWidth, forDepth) * margin
}

/** Share of the route flown after `tau` (0..1) of the travel time: constant speed with short ramps at both ends. */
export function travelProgress(tau: number, ramp = FLYOVER_SPEED_RAMP): number {
  const x = clamp01(tau)
  if (ramp <= 0) {
    return x
  }
  const cruise = 1 / (1 - ramp)
  if (x < ramp) {
    return (cruise * x * x) / (2 * ramp)
  }
  if (x > 1 - ramp) {
    const rest = 1 - x
    return 1 - ((cruise * rest * rest) / (2 * ramp))
  }
  return cruise * ((ramp / 2) + (x - ramp))
}

export function createFlyoverCamera(points: readonly FlyoverTrackPoint[], params: FlyoverCameraParams): FlyoverCamera {
  const { durationMs, aspect } = params
  const cameraDistance = params.cameraDistance ?? FLYOVER_DEFAULT_CAMERA_DISTANCE
  const route = buildFlyoverRoute(points)
  const { totalM } = route

  const followDistanceM = getFollowDistanceM(totalM, cameraDistance)
  const { introEnd, travelEnd, outroEnd, flatTransitionEnd } = computeFlyoverSegments(durationMs)

  const startPoint = route.pointAt(0)
  const endPoint = route.pointAt(totalM)
  const startHeading = route.headingAt(0)
  const endHeading = route.headingAt(totalM)
  const endBearing = endHeading + FLYOVER_OUTRO_ORBIT_DEG

  const panoramaDistanceM = Math.max(
    followDistanceM * FLYOVER_PANORAMA_MIN_FOLLOW_RATIO,
    distanceToFitRoute(route, startHeading, FLYOVER_PITCH.introStart, aspect),
    distanceToFitRoute(route, endBearing, FLYOVER_PITCH.outroEnd, aspect),
  )

  // The top-down shot faces north; its distance frames the whole route with a margin.
  const flatDistanceM = distanceToFitRoute(route, 0, FLYOVER_PITCH.flat, aspect, FLYOVER_FLAT_MARGIN)

  /** Where the bearing wants to be (unlimited turn rate, unwrapped degrees). */
  function desiredBearing(tMs: number): number {
    if (tMs < introEnd) {
      return startHeading
    }
    if (tMs < travelEnd) {
      const tau = (tMs - introEnd) / (travelEnd - introEnd)
      return route.headingAt(travelProgress(tau) * totalM)
    }
    const u = (tMs - travelEnd) / (outroEnd - travelEnd)
    return endHeading + (FLYOVER_OUTRO_ORBIT_DEG * easeInOutCubic(Math.min(1, u)))
  }

  // The turn-rate limit is stateful, so it is run once over a fine time grid and then looked up.
  // It only covers up to the end of the outro: the turn back to north afterwards is a plain eased
  // rotation (shortest way) that must end exactly at 0, so it is not rate limited.
  const stepCount = Math.max(1, Math.ceil(outroEnd / FLYOVER_BEARING_STEP_MS))
  const maxStepDeg = FLYOVER_MAX_TURN_DEG_PER_SEC * (FLYOVER_BEARING_STEP_MS / 1000)
  const bearingTable: number[] = [desiredBearing(0)]
  for (let k = 1; k <= stepCount; k++) {
    const wanted = desiredBearing(Math.min(outroEnd, k * FLYOVER_BEARING_STEP_MS))
    const previous = bearingTable[k - 1]
    bearingTable.push(previous + Math.max(-maxStepDeg, Math.min(maxStepDeg, wanted - previous)))
  }

  const bearingAtOutroEnd = bearingTable[stepCount]
  // Shortest signed turn from there to north (0 / 360).
  const turnToNorth = ((((0 - bearingAtOutroEnd) % 360) + 540) % 360) - 180

  function bearingAt(tMs: number): number {
    if (tMs >= outroEnd) {
      const u = flatTransitionEnd > outroEnd ? (tMs - outroEnd) / (flatTransitionEnd - outroEnd) : 1
      return normalizeDegrees(bearingAtOutroEnd + (turnToNorth * easeInOutCubic(u)))
    }
    const position = Math.min(stepCount, Math.max(0, tMs / FLYOVER_BEARING_STEP_MS))
    const i = Math.floor(position)
    const next = Math.min(i + 1, stepCount)
    return normalizeDegrees(lerp(bearingTable[i], bearingTable[next], position - i))
  }

  function lerpGeo(a: FlyoverGeoPoint, b: FlyoverGeoPoint, t: number): FlyoverGeoPoint {
    return {
      lng: lerp(a.lng, b.lng, t),
      lat: lerp(a.lat, b.lat, t),
      altM: lerp(a.altM, b.altM, t) 
    }
  }

  function frameAt(rawMs: number): FlyoverFrame {
    const tMs = Math.min(durationMs, Math.max(0, Number.isFinite(rawMs) ? rawMs : 0))
    const bearingDeg = bearingAt(tMs)

    if (tMs < introEnd) {
      const e = easeInOutCubic(tMs / introEnd)
      return {
        progress: 0,
        camera: {
          target: lerpGeo(route.center, startPoint, e),
          distanceM: lerpLog(panoramaDistanceM, followDistanceM, e),
          bearingDeg,
          pitchDeg: lerp(FLYOVER_PITCH.introStart, FLYOVER_PITCH.follow, e),
        },
      }
    }
    if (tMs < travelEnd) {
      const progress = travelProgress((tMs - introEnd) / (travelEnd - introEnd))
      return {
        progress,
        camera: {
          target: route.pointAt(progress * totalM),
          distanceM: followDistanceM,
          bearingDeg,
          pitchDeg: FLYOVER_PITCH.follow,
        },
      }
    }
    if (tMs < outroEnd) {
      const e = easeInOutCubic((tMs - travelEnd) / (outroEnd - travelEnd))
      return {
        progress: 1,
        camera: {
          target: lerpGeo(endPoint, route.center, e),
          distanceM: lerpLog(followDistanceM, panoramaDistanceM, e),
          bearingDeg,
          pitchDeg: lerp(FLYOVER_PITCH.follow, FLYOVER_PITCH.outroEnd, e),
        },
      }
    }
    // Flat transition, then hold: top-down, north up, route centered and still.
    const e = easeInOutCubic(flatTransitionEnd > outroEnd ? (tMs - outroEnd) / (flatTransitionEnd - outroEnd) : 1)
    return {
      progress: 1,
      camera: {
        target: route.center,
        distanceM: lerpLog(panoramaDistanceM, flatDistanceM, e),
        bearingDeg,
        pitchDeg: lerp(FLYOVER_PITCH.outroEnd, FLYOVER_PITCH.flat, e),
      },
    }
  }

  return {
    durationMs,
    totalM,
    panoramaDistanceM,
    flatDistanceM,
    followDistanceM,
    route,
    frameAt 
  }
}
