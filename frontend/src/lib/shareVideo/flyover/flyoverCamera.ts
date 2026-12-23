import {
  FLYOVER_BEARING_STEP_MS,
  FLYOVER_DEFAULT_CAMERA_DISTANCE,
  FLYOVER_DISTANCE_FACTORS,
  FLYOVER_DISTANCE_MINIMUMS,
  FLYOVER_FOLLOW_DISTANCE,
  FLYOVER_MARKER_CLEARANCE_M,
  FLYOVER_MARKER_FADE_GRID_MS,
  FLYOVER_MARKER_FADE_SIGMA_SECONDS,
  FLYOVER_MARKER_SCREEN_Y,
  FLYOVER_MAX_TURN_DEG_PER_SEC,
  FLYOVER_OCCLUSION_CLEARANCE_M,
  FLYOVER_OCCLUSION_GRID_MS,
  FLYOVER_OCCLUSION_LEAD_SECONDS,
  FLYOVER_OCCLUSION_RAY_SAMPLES,
  FLYOVER_OCCLUSION_ROUTE_OFFSETS,
  FLYOVER_ALTITUDE_DAMP_GRID_MS,
  FLYOVER_ALTITUDE_DAMP_SIGMA_SECONDS,
  FLYOVER_ALTITUDE_FOLLOW_SECONDS,
  FLYOVER_MAX_PITCH_RATE_DEG_PER_SEC,
  FLYOVER_PITCH_ROUND_SECONDS,
  FLYOVER_MAX_VERTICAL_ACCEL_MPS2,
  FLYOVER_MAX_VERTICAL_SPEED_MPS,
  FLYOVER_PITCH_MIN,
  FLYOVER_PITCH_SEARCH_STEP,
  FLYOVER_ALTITUDE_SMOOTH_RATIO,
  FLYOVER_OUTRO_ORBIT_DEG,
  FLYOVER_FLAT_MARGIN,
  FLYOVER_PANORAMA_MARGIN,
  FLYOVER_PANORAMA_MIN_FOLLOW_RATIO,
  FLYOVER_PITCH,
  FLYOVER_SPEED_RAMP,
  MAP_VERTICAL_FOV_RAD,
} from './constants'
import type { ElevationSampler } from './demSampler'
import { computeFlyoverSegments } from './flyoverTimeline'
import type { FrameInsets } from './framing'
import { lerp, lerpLog, normalizeDegrees, smoothGaussian } from './geo'
import { toCameraPose } from './mapCamera'
import { buildFlyoverRoute, type FlyoverGeoPoint, type FlyoverRoute, type FlyoverTrackPoint } from './route'
import { TERRAIN_EXAGGERATION } from '../../mapTiles'
import { clamp01, easeInOutCubic } from '../timeline'
import type { FlyoverCameraDistance, FlyoverCameraMode, FlyoverPartSeconds } from '../types'

/** The camera orbits `target` at `distanceM`, looking at it from `pitchDeg` off vertical, facing `bearingDeg`. */
export interface FlyoverCameraState {
  target: FlyoverGeoPoint;
  distanceM: number;
  /** Compass heading the camera faces, [0, 360). */
  bearingDeg: number;
  /** Where the camera sits: `distanceM` away from `target` at this pitch. */
  pitchDeg: number;
  /** Extra tilt of the view direction only (degrees), which moves the target down the screen without moving the camera. */
  aimOffsetDeg: number;
}

export interface FlyoverFrame {
  camera: FlyoverCameraState;
  /** Share (0..1) of the route already flown; 0 during the intro, 1 during the outro. */
  progress: number;
  /** 0..1 opacity of the moving point: it fades out while terrain hides it. */
  markerAlpha: number;
  /** true = `camera.target.altM` is the sampled terrain height (exact, deterministic); false = the GPS altitude only. */
  groundFromTerrain: boolean;
}

export interface FlyoverCameraParams {
  durationMs: number;
  cameraDistance?: FlyoverCameraDistance;
  /** Absent = 'auto'. 'overhead' looks straight down on the moving point, north up, while travelling. */
  cameraMode?: FlyoverCameraMode;
  /** Follow pitch of the travel (degrees from straight down); absent = `FLYOVER_PITCH.follow`. Ignored by 'overhead'. */
  followPitchDeg?: number;
  /** Seconds of the parts around the travel; an absent part keeps its default length, 0 leaves it out. */
  parts?: Partial<FlyoverPartSeconds>;
  /** Share of the route flown after a share of the travel time; absent = `travelProgress` (even by distance). */
  travelProgressAt?: (tau: number) => number;
  /** Frame width / height (9 / 16 for the share video); decides how far the panorama must pull back. */
  aspect: number;
  /** Where the moving point is kept while following (share of the frame height); absent = FLYOVER_MARKER_SCREEN_Y. */
  markerScreenY?: number;
  /** The part of the frame the whole-route shots put the route in; absent = all of it. */
  safeArea?: FrameInsets;
  /** Vertical stretch of the map's terrain (0 = flat), for GPS altitudes used without `terrain`; absent = 1.5. */
  terrainExaggeration?: number;
  /** Terrain heights for occlusion avoidance and aiming; absent = no avoidance (e.g. while the terrain is loading). */
  terrain?: ElevationSampler | null;
}

export interface FlyoverCamera {
  durationMs: number;
  totalM: number;
  panoramaDistanceM: number;
  /** Distance of the final top-down shot. */
  flatDistanceM: number;
  followDistanceM: number;
  route: FlyoverRoute;
  /** Line-of-sight test against the same terrain the camera uses (for tests). */
  isClear: (from: { lng: number; lat: number; altitudeM: number; }, to: FlyoverGeoPoint, clearanceM: number) => boolean;
  /** Pure and deterministic: the same `tMs` always yields the same frame. */
  frameAt: (tMs: number) => FlyoverFrame;
}

const TAN_HALF_V = Math.tan(MAP_VERTICAL_FOV_RAD / 2)
const DEG = Math.PI / 180
const METERS_PER_DEG = DEG * 6_371_008.8
/** Tilt (degrees) that puts the target at `screenY` (share of the frame height, from the top). */
function aimOffsetFor(screenY: number): number {
  return Math.atan((screenY - 0.5) * 2 * TAN_HALF_V) / DEG
}

export const FLYOVER_AIM_OFFSET_DEG = aimOffsetFor(FLYOVER_MARKER_SCREEN_Y)

const WHOLE_FRAME: FrameInsets = {
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
}

/**
 * The target that shows `point` in the middle of `safeArea` instead of the middle of the frame, seen from `distanceM`.
 * Exact for a top-down view, close enough for the tilted panorama.
 */
function centerInSafeArea(
  point: FlyoverGeoPoint,
  safeArea: FrameInsets,
  { distanceM, bearingDeg, pitchDeg, aspect }: { distanceM: number; bearingDeg: number; pitchDeg: number; aspect: number; },
): FlyoverGeoPoint {
  const heightM = 2 * distanceM * TAN_HALF_V
  // How far the safe area's middle is from the frame's, to the right and up.
  const rightM = ((safeArea.left - safeArea.right) / 2) * heightM * aspect
  const upM = (((safeArea.bottom - safeArea.top) / 2) * heightM) / Math.cos(pitchDeg * DEG)
  const sin = Math.sin(bearingDeg * DEG)
  const cos = Math.cos(bearingDeg * DEG)
  // The target moves the opposite way.
  const eastM = -((rightM * cos) + (upM * sin))
  const northM = -((upM * cos) - (rightM * sin))
  return {
    lng: point.lng + (eastM / (METERS_PER_DEG * Math.cos(point.lat * DEG))),
    lat: point.lat + (northM / METERS_PER_DEG),
    altM: point.altM,
  }
}

export function getFollowDistanceM(totalM: number, cameraDistance: FlyoverCameraDistance): number {
  const { ratio, minM, maxM } = FLYOVER_FOLLOW_DISTANCE
  const standard = Math.min(maxM, Math.max(minM, totalM * ratio))
  return Math.max(standard * FLYOVER_DISTANCE_FACTORS[cameraDistance], FLYOVER_DISTANCE_MINIMUMS[cameraDistance] ?? 0)
}

/**
 * Camera distance that keeps the whole route inside `safeArea`, with the target where `centerInSafeArea` puts it.
 * Unlike `distanceToFitRoute` this follows the perspective and the climb (`riseM`, per route sample, above the
 * target): in a square or landscape frame the depth is the limiting side, where both matter.
 */
function distanceToFitSafeArea(
  route: FlyoverRoute,
  riseM: number[],
  { bearingDeg, pitchDeg, aspect, margin }: { bearingDeg: number; pitchDeg: number; aspect: number; margin: number; },
  safeArea: FrameInsets,
): number {
  const sin = Math.sin(bearingDeg * DEG)
  const cos = Math.cos(bearingDeg * DEG)
  const pitchSin = Math.sin(pitchDeg * DEG)
  const pitchCos = Math.cos(pitchDeg * DEG)
  // The safe area as shares of the frame: its middle from the frame's (right, up) and its half size.
  const middleX = (safeArea.left - safeArea.right) / 2
  const middleY = (safeArea.bottom - safeArea.top) / 2
  const halfW = (1 - safeArea.left - safeArea.right) / 2 / margin
  const halfH = (1 - safeArea.top - safeArea.bottom) / 2 / margin

  const fits = (distanceM: number): boolean => route.samples.every((p, k) => {
    const heightM = 2 * distanceM * TAN_HALF_V
    const across = (p.x * cos) - (p.y * sin) + (middleX * heightM * aspect)
    const along = (p.x * sin) + (p.y * cos) + ((middleY * heightM) / pitchCos)
    const depth = distanceM + (along * pitchSin) - (riseM[k] * pitchCos)
    const up = (along * pitchCos) + (riseM[k] * pitchSin)
    return depth > 0
      && Math.abs((across / (depth * 2 * TAN_HALF_V * aspect)) - middleX) <= halfW
      && Math.abs((up / (depth * 2 * TAN_HALF_V)) - middleY) <= halfH
  })

  let near = 0
  let far = 100
  while (!fits(far) && far < 1e7) {
    near = far
    far *= 2
  }
  for (let i = 0; i < 30; i++) {
    const middle = (near + far) / 2
    if (fits(middle)) {
      far = middle
    } else {
      near = middle
    }
  }
  return far
}

/** Camera distance that frames the whole route (width is normally the limiting side in a portrait frame). */
function distanceToFitRoute(
  route: FlyoverRoute,
  bearingDeg: number,
  pitchDeg: number,
  aspect: number,
  margin: number,
): number {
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

/** Smoothed `values` sampled at `index` (linear between entries). */
function sampleTable(values: readonly number[], index: number): number {
  const clamped = Math.min(values.length - 1, Math.max(0, index))
  const i = Math.floor(clamped)
  const next = Math.min(i + 1, values.length - 1)
  return lerp(values[i], values[next], clamped - i)
}

/** Minimum over +-`radius` entries (a camera that must rise at some moment has to start rising `radius` earlier). */
function erodeMin(values: readonly number[], radius: number): number[] {
  return values.map((_, i) => {
    let min = Infinity
    for (let j = Math.max(0, i - radius); j <= Math.min(values.length - 1, i + radius); j++) {
      min = Math.min(min, values[j])
    }
    return min
  })
}

/**
 * Caps how fast the pitch changes. Both passes only ever lower values, so sight lines that were clear stay clear:
 * the backward pass starts lowering the pitch early (before an obstacle), the forward pass raises it back slowly.
 */
function limitPitchRate(values: readonly number[], gridMs: number): number[] {
  const maxStep = FLYOVER_MAX_PITCH_RATE_DEG_PER_SEC * (gridMs / 1000)
  const out = [...values]
  for (let i = out.length - 2; i >= 0; i--) {
    out[i] = Math.min(out[i], out[i + 1] + maxStep)
  }
  for (let i = 1; i < out.length; i++) {
    out[i] = Math.min(out[i], out[i - 1] + maxStep)
  }
  return out
}

/**
 * Damped version of a height signal: Gaussian smoothing over time, then a follower with limited speed and
 * acceleration (so even a cliff can not make the camera jump). Deterministic: runs once over the whole grid.
 */
function dampHeights(values: readonly number[], gridMs: number): number[] {
  const dt = gridMs / 1000
  const smooth = smoothGaussian(values, FLYOVER_ALTITUDE_DAMP_SIGMA_SECONDS / dt)
  const out: number[] = [values[0]]
  let velocity = 0
  for (let i = 1; i < smooth.length; i++) {
    const previous = out[i - 1]
    const error = smooth[i] - previous
    // Close the gap in about FOLLOW seconds (first-order lag), but never faster than the speed cap.
    const wanted = Math.max(-FLYOVER_MAX_VERTICAL_SPEED_MPS, Math.min(FLYOVER_MAX_VERTICAL_SPEED_MPS, error / FLYOVER_ALTITUDE_FOLLOW_SECONDS))
    const maxChange = FLYOVER_MAX_VERTICAL_ACCEL_MPS2 * dt
    velocity += Math.max(-maxChange, Math.min(maxChange, wanted - velocity))
    out.push(previous + (velocity * dt))
  }
  return out
}

export function createFlyoverCamera(points: readonly FlyoverTrackPoint[], params: FlyoverCameraParams): FlyoverCamera {
  const { durationMs, aspect } = params
  const terrain = params.terrain ?? null
  const exaggeration = params.terrainExaggeration ?? TERRAIN_EXAGGERATION
  const cameraDistance = params.cameraDistance ?? FLYOVER_DEFAULT_CAMERA_DISTANCE
  const overhead = params.cameraMode === 'overhead'
  const followPitchDeg = overhead ? FLYOVER_PITCH.flat : (params.followPitchDeg ?? FLYOVER_PITCH.follow)
  // Avoidance only ever looks further down than the picked pitch, never flatter.
  const minPitchDeg = Math.min(followPitchDeg, FLYOVER_PITCH_MIN)
  const aimOffsetDeg = overhead ? 0 : aimOffsetFor(params.markerScreenY ?? FLYOVER_MARKER_SCREEN_Y)
  const safeArea = params.safeArea ?? WHOLE_FRAME
  const route = buildFlyoverRoute(points)
  const { totalM } = route

  // The camera follows a smoothed height, whose gap to the real ground grows with the exaggeration. Beyond the default
  // stretch it backs off by the same factor, so the moving point stays where it is on screen.
  const followDistanceM = getFollowDistanceM(totalM, cameraDistance) * Math.max(1, exaggeration / TERRAIN_EXAGGERATION)
  const { introEnd, travelEnd, outroEnd, flatTransitionEnd } = computeFlyoverSegments(durationMs, params.parts)
  const hasOutro = outroEnd > travelEnd
  const hasFlat = flatTransitionEnd > outroEnd
  const progressAt = params.travelProgressAt ?? travelProgress

  // Ground height under the route as the map draws it: sampled terrain, else the exaggerated GPS altitude.
  const sampleCount = route.samples.length
  const stepM = totalM / (sampleCount - 1)
  const groundRaw = route.samples.map((_, k) => {
    const at = route.pointAt(k * stepM)
    return terrain?.(at.lng, at.lat) ?? (at.altM * exaggeration)
  })
  const ground = smoothGaussian(groundRaw, (FLYOVER_ALTITUDE_SMOOTH_RATIO * (sampleCount - 1)) / 4)
  const centerGround = ground.reduce((sum, g) => sum + g, 0) / sampleCount

  function groundAt(distanceM: number): number {
    return sampleTable(ground, stepM > 0 ? distanceM / stepM : 0)
  }

  function pointOnRoute(distanceM: number): FlyoverGeoPoint {
    const clamped = Math.min(totalM, Math.max(0, distanceM))
    return {
      ...route.pointAt(clamped),
      altM: groundAt(clamped) 
    }
  }

  const center: FlyoverGeoPoint = {
    ...route.center,
    altM: centerGround 
  }
  const startPoint = pointOnRoute(0)
  const endPoint = pointOnRoute(totalM)
  // Overhead stays north up, so the intro and the outro start from north too.
  const startHeading = overhead ? 0 : route.headingAt(0)
  const endHeading = overhead ? 0 : route.headingAt(totalM)
  const endBearing = endHeading + FLYOVER_OUTRO_ORBIT_DEG

  /** A 9:16 frame (no safe area) keeps the fit it has always had. */
  const fitDistance = (bearingDeg: number, pitchDeg: number, margin = FLYOVER_PANORAMA_MARGIN): number => (params.safeArea
    ? distanceToFitSafeArea(route, ground.map(g => g - centerGround), {
      bearingDeg,
      pitchDeg,
      aspect,
      margin,
    }, safeArea)
    : distanceToFitRoute(route, bearingDeg, pitchDeg, aspect, margin))

  const panoramaDistanceM = Math.max(
    followDistanceM * FLYOVER_PANORAMA_MIN_FOLLOW_RATIO,
    fitDistance(startHeading, FLYOVER_PITCH.introStart),
    fitDistance(endBearing, FLYOVER_PITCH.outroEnd),
  )

  // The top-down shot faces north; its distance frames the whole route with a margin.
  const flatDistanceM = fitDistance(0, FLYOVER_PITCH.flat, FLYOVER_FLAT_MARGIN)

  /** Where the bearing wants to be (unlimited turn rate, unwrapped degrees). */
  function desiredBearing(tMs: number): number {
    if (tMs < introEnd) {
      return startHeading
    }
    if (tMs < travelEnd) {
      const tau = (tMs - introEnd) / (travelEnd - introEnd)
      return overhead ? 0 : route.headingAt(progressAt(tau) * totalM)
    }
    if (!hasOutro) {
      return endHeading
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
      // Without the flat part the camera keeps facing where it was.
      const u = hasFlat ? (tMs - outroEnd) / (flatTransitionEnd - outroEnd) : 0
      return normalizeDegrees(bearingAtOutroEnd + (turnToNorth * easeInOutCubic(u)))
    }
    const position = Math.min(stepCount, Math.max(0, tMs / FLYOVER_BEARING_STEP_MS))
    const i = Math.floor(position)
    const next = Math.min(i + 1, stepCount)
    return normalizeDegrees(lerp(bearingTable[i], bearingTable[next], position - i))
  }

  /** Where the whole-route shots aim, so that the route sits in the safe area. */
  const framedCenter = (distanceM: number, bearingDeg: number, pitchDeg: number): FlyoverGeoPoint => (params.safeArea
    ? centerInSafeArea(center, safeArea, {
      distanceM,
      bearingDeg,
      pitchDeg,
      aspect,
    })
    : center)
  const introCenter = framedCenter(panoramaDistanceM, startHeading, FLYOVER_PITCH.introStart)
  const outroCenter = framedCenter(panoramaDistanceM, normalizeDegrees(bearingAtOutroEnd), FLYOVER_PITCH.outroEnd)
  const flatCenter = framedCenter(flatDistanceM, 0, FLYOVER_PITCH.flat)

  function lerpGeo(a: FlyoverGeoPoint, b: FlyoverGeoPoint, t: number): FlyoverGeoPoint {
    return {
      lng: lerp(a.lng, b.lng, t),
      lat: lerp(a.lat, b.lat, t),
      altM: lerp(a.altM, b.altM, t) 
    }
  }

  /** A route point at its raw terrain height: sight lines end on the real ground, not on the smoothed profile. */
  function sightPoint(distanceM: number): FlyoverGeoPoint {
    const point = pointOnRoute(distanceM)
    return {
      ...point,
      altM: terrain?.(point.lng, point.lat) ?? point.altM 
    }
  }

  /** true when the straight line from the camera to `to` stays `clearanceM` above the sampled terrain. */
  function isClear(from: { lng: number; lat: number; altitudeM: number; }, to: FlyoverGeoPoint, clearanceM: number): boolean {
    if (!terrain) {
      return true
    }
    // Stop short of the end: the point itself sits on the ground.
    const reach = 0.92
    for (let i = 1; i <= FLYOVER_OCCLUSION_RAY_SAMPLES; i++) {
      const u = (i / FLYOVER_OCCLUSION_RAY_SAMPLES) * reach
      const height = terrain(lerp(from.lng, to.lng, u), lerp(from.lat, to.lat, u))
      if (height !== null && height + clearanceM > lerp(from.altitudeM, to.altM, u)) {
        return false
      }
    }
    return true
  }

  /** Largest pitch (<= the follow pitch) from which the moving point and the route around it stay in sight. */
  function requiredPitchAt(distanceAlongM: number, bearingDeg: number): number {
    const marker = pointOnRoute(distanceAlongM)
    const targets = FLYOVER_OCCLUSION_ROUTE_OFFSETS.map(offset => sightPoint(distanceAlongM + (offset * followDistanceM)))
    for (let pitch: number = followPitchDeg; pitch > minPitchDeg; pitch -= FLYOVER_PITCH_SEARCH_STEP) {
      const pose = toCameraPose({
        target: marker,
        distanceM: followDistanceM,
        bearingDeg,
        pitchDeg: pitch,
        aimOffsetDeg: 0,
      }, marker.altM)
      if (targets.every(target => isClear(pose, target, FLYOVER_OCCLUSION_CLEARANCE_M))) {
        return pitch
      }
    }
    return minPitchDeg
  }

  // Follow pitch over the travel: lowered (camera higher) where terrain would hide the route, computed for the
  // whole travel up front so the camera can start rising early and settle smoothly.
  const travelMs = travelEnd - introEnd
  const pitchGridCount = Math.max(2, Math.ceil(travelMs / FLYOVER_OCCLUSION_GRID_MS) + 1)
  const pitchGridMs = travelMs / (pitchGridCount - 1)
  let pitchTable: number[] | null = null
  // Straight down nothing can hide the route, so overhead needs no avoidance.
  if (terrain && !overhead) {
    const required = Array.from({ length: pitchGridCount }, (_, i) => {
      const t = introEnd + (i * pitchGridMs)
      return requiredPitchAt(progressAt((t - introEnd) / travelMs) * totalM, bearingAt(t))
    })
    const leadSamples = Math.max(1, Math.round((FLYOVER_OCCLUSION_LEAD_SECONDS * 1000) / pitchGridMs))
    // Rate limit, round off the corners the limiter leaves, limit again (a second pass can only lower a little).
    const limited = limitPitchRate(smoothGaussian(erodeMin(required, leadSamples), leadSamples / 3), pitchGridMs)
    pitchTable = limitPitchRate(smoothGaussian(limited, FLYOVER_PITCH_ROUND_SECONDS * 1000 / pitchGridMs), pitchGridMs)
  }

  function followPitchAt(tMs: number): number {
    return pitchTable ? sampleTable(pitchTable, (tMs - introEnd) / pitchGridMs) : followPitchDeg
  }

  function rawFrameAt(tMs: number): Omit<FlyoverFrame, 'markerAlpha'> {
    const bearingDeg = bearingAt(tMs)
    const base = { groundFromTerrain: terrain !== null }

    if (tMs < introEnd) {
      const e = easeInOutCubic(tMs / introEnd)
      return {
        ...base,
        progress: 0,
        camera: {
          target: lerpGeo(introCenter, startPoint, e),
          distanceM: lerpLog(panoramaDistanceM, followDistanceM, e),
          bearingDeg,
          pitchDeg: lerp(FLYOVER_PITCH.introStart, followPitchAt(introEnd), e),
          aimOffsetDeg: aimOffsetDeg * e,
        },
      }
    }
    if (tMs < travelEnd) {
      const progress = progressAt((tMs - introEnd) / (travelEnd - introEnd))
      return {
        ...base,
        progress,
        camera: {
          target: pointOnRoute(progress * totalM),
          distanceM: followDistanceM,
          bearingDeg,
          pitchDeg: followPitchAt(tMs),
          aimOffsetDeg,
        },
      }
    }
    if (tMs < outroEnd) {
      const e = easeInOutCubic((tMs - travelEnd) / (outroEnd - travelEnd))
      return {
        ...base,
        progress: 1,
        camera: {
          target: lerpGeo(endPoint, outroCenter, e),
          distanceM: lerpLog(followDistanceM, panoramaDistanceM, e),
          bearingDeg,
          pitchDeg: lerp(followPitchAt(travelEnd), FLYOVER_PITCH.outroEnd, e),
          aimOffsetDeg: aimOffsetDeg * (1 - e),
        },
      }
    }
    // Flat transition, then hold. It starts from wherever the camera was left: the panorama, or the end of the travel.
    const from = hasOutro
      ? {
        target: outroCenter,
        distanceM: panoramaDistanceM,
        pitchDeg: FLYOVER_PITCH.outroEnd,
        aimOffsetDeg: 0,
      }
      : {
        target: endPoint,
        distanceM: followDistanceM,
        pitchDeg: followPitchAt(travelEnd),
        aimOffsetDeg,
      }
    // Without the flat part that pose is simply held.
    const e = hasFlat ? easeInOutCubic((tMs - outroEnd) / (flatTransitionEnd - outroEnd)) : 0
    return {
      ...base,
      progress: 1,
      camera: {
        target: lerpGeo(from.target, flatCenter, e),
        distanceM: lerpLog(from.distanceM, flatDistanceM, e),
        bearingDeg,
        pitchDeg: lerp(from.pitchDeg, FLYOVER_PITCH.flat, e),
        aimOffsetDeg: from.aimOffsetDeg * (1 - e),
      },
    }
  }

  // The look-at height is damped over the travel only; the intro is a plain eased move. After the travel the
  // leftover difference to the undamped height fades out during the outro (without one, during the flat part), so the
  // flat hold is exactly on the center. With neither the camera stays put and so does the difference.
  const dampCount = Math.max(2, Math.ceil((travelEnd - introEnd) / FLYOVER_ALTITUDE_DAMP_GRID_MS) + 1)
  const dampGridMs = (travelEnd - introEnd) / (dampCount - 1)
  const rawHeights = Array.from({ length: dampCount }, (_, i) => rawFrameAt(introEnd + (i * dampGridMs)).camera.target.altM)
  const dampedHeights = dampHeights(rawHeights, dampGridMs)
  const offsetAtTravelEnd = dampedHeights[dampCount - 1] - rawHeights[dampCount - 1]
  const offsetFadeEnd = hasOutro ? outroEnd : (hasFlat ? flatTransitionEnd : null)

  function baseFrameAt(tMs: number): Omit<FlyoverFrame, 'markerAlpha'> {
    const frame = rawFrameAt(tMs)
    let altM: number
    if (tMs < introEnd) {
      return frame
    }
    if (tMs < travelEnd) {
      altM = sampleTable(dampedHeights, (tMs - introEnd) / dampGridMs)
    } else {
      const u = offsetFadeEnd === null ? 0 : Math.min(1, (tMs - travelEnd) / (offsetFadeEnd - travelEnd))
      altM = frame.camera.target.altM + (offsetAtTravelEnd * (1 - easeInOutCubic(u)))
    }
    return {
      ...frame,
      camera: {
        ...frame.camera,
        target: {
          ...frame.camera.target,
          altM 
        } 
      } 
    }
  }

  // The moving point fades out while terrain hides it. Blocked / clear is sampled on a grid, then smoothed
  // so the opacity never flickers.
  const fadeCount = Math.max(2, Math.ceil(durationMs / FLYOVER_MARKER_FADE_GRID_MS) + 1)
  const fadeGridMs = durationMs / (fadeCount - 1)
  let alphaTable: number[] | null = null
  if (terrain) {
    const blocked = Array.from({ length: fadeCount }, (_, i) => {
      const frame = baseFrameAt(i * fadeGridMs)
      if (overhead && frame.camera.pitchDeg === FLYOVER_PITCH.flat) {
        return 0
      }
      const pose = toCameraPose(frame.camera, frame.camera.target.altM)
      return isClear(pose, sightPoint(frame.progress * totalM), FLYOVER_MARKER_CLEARANCE_M) ? 0 : 1
    })
    const smoothed = smoothGaussian(blocked, (FLYOVER_MARKER_FADE_SIGMA_SECONDS * 1000) / fadeGridMs)
    alphaTable = smoothed.map(v => 1 - v)
  }

  function frameAt(rawMs: number): FlyoverFrame {
    const tMs = Math.min(durationMs, Math.max(0, Number.isFinite(rawMs) ? rawMs : 0))
    return {
      ...baseFrameAt(tMs),
      markerAlpha: alphaTable ? sampleTable(alphaTable, tMs / fadeGridMs) : 1,
    }
  }

  return {
    durationMs,
    totalM,
    panoramaDistanceM,
    flatDistanceM,
    followDistanceM,
    route,
    isClear,
    frameAt 
  }
}
