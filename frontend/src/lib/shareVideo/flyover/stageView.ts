import { MAP_VERTICAL_FOV_RAD } from './constants'
import type { FlyoverCameraState } from './flyoverCamera'
import { createLocalFrame, toLocal } from './geo'
import { type FlyoverCameraPose, toCameraPose } from './mapCamera'
import type { StageView, VideoStage } from '../types'

const DEG = Math.PI / 180
/** Steepest view direction of a free view: the map allows 85 and computes the camera differently close to the horizon. */
const MAX_VIEW_PITCH_DEG = 84
/** A free view's camera stays at least this far (meters) above the ground right under it. */
const GROUND_CLEARANCE_M = 10
const PITCH_STEP_DEG = 2.5

/** Ground height (meters, as the map draws it) at a coordinate; null where unknown. */
export type GroundLookup = (lng: number, lat: number) => number | null

/**
 * Vertical field of view of a map covering the whole stage. It keeps the focal length (in pixels) of a map that only
 * covers the frame, so with the same camera and a shared center both draw the same picture inside the frame.
 */
export function stageVerticalFovRad({ height, frame }: VideoStage): number {
  if (height === frame.height) {
    return MAP_VERTICAL_FOV_RAD
  }
  return 2 * Math.atan(Math.tan(MAP_VERTICAL_FOV_RAD / 2) * height / frame.height)
}

export interface FreeViewCamera {
  camera: FlyoverCameraState;
  /** false = the ground height under the target is unknown, `camera.target.altM` is the fallback. */
  groundFromTerrain: boolean;
}

/**
 * The orbit camera of a free view. Where the terrain would swallow the camera, the pitch is lowered (the camera rises
 * while still looking at the target).
 */
export function freeViewCamera(view: StageView, groundAt: GroundLookup, fallbackAltM: number): FreeViewCamera {
  const ground = groundAt(view.target.lng, view.target.lat)
  const altM = ground ?? fallbackAltM
  const at = (pitchDeg: number): FlyoverCameraState => ({
    target: {
      lng: view.target.lng,
      lat: view.target.lat,
      altM,
    },
    distanceM: view.distanceM,
    bearingDeg: view.bearingDeg,
    pitchDeg,
    aimOffsetDeg: view.aimOffsetDeg,
  })
  const isUnderground = (pitchDeg: number) => {
    const pose = toCameraPose(at(pitchDeg), altM)
    const floor = groundAt(pose.lng, pose.lat)
    return floor !== null && pose.altitudeM < floor + GROUND_CLEARANCE_M
  }
  let pitch = Math.max(0, Math.min(view.pitchDeg, MAX_VIEW_PITCH_DEG - view.aimOffsetDeg))
  while (pitch > 0 && isUnderground(pitch)) {
    pitch = Math.max(0, pitch - PITCH_STEP_DEG)
  }
  return {
    camera: at(pitch),
    groundFromTerrain: ground !== null,
  }
}

/** false for a point behind the camera, which a perspective projection would mirror back onto the screen. */
export function isAheadOfCamera(pose: FlyoverCameraPose, point: { lng: number; lat: number; altM: number; }): boolean {
  const { x, y } = toLocal(point.lat, point.lng, createLocalFrame(pose.lat, pose.lng))
  const pitch = pose.pitchDeg * DEG
  const bearing = pose.bearingDeg * DEG
  const forward = (x * Math.sin(bearing)) + (y * Math.cos(bearing))
  return (forward * Math.sin(pitch)) - ((point.altM - pose.altitudeM) * Math.cos(pitch)) > 0
}
