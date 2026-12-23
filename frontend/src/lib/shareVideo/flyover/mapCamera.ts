import type { FlyoverCameraState } from './flyoverCamera'
import { bearingToOffset } from './geo'

const METERS_PER_DEG_LAT = (Math.PI / 180) * 6_371_008.8
const DEG = Math.PI / 180

/** Where the camera itself sits (absolute, above sea level) and how it is oriented. */
export interface FlyoverCameraPose {
  lng: number;
  lat: number;
  altitudeM: number;
  bearingDeg: number;
  pitchDeg: number;
}

/**
 * Orbit camera -> absolute camera position. The camera sits `distanceM` from the target, behind it
 * (opposite to the bearing) and above it; the view direction is tilted by `aimOffsetDeg` more than the orbit (see FlyoverCameraState). `groundAltitudeM` is the altitude of the
 * target as the map draws it (terrain exaggeration included).
 *
 * This (position + rotation) is fed to MapLibre's `calculateCameraOptionsFromCameraLngLatAltRotation`, which makes
 * the result independent of the previous frame's terrain elevation (a plain center / zoom `jumpTo` is not) and of
 * the canvas size (the vertical field of view is fixed).
 */
export function toCameraPose(camera: FlyoverCameraState, groundAltitudeM: number): FlyoverCameraPose {
  const pitch = camera.pitchDeg * DEG
  const horizontalM = camera.distanceM * Math.sin(pitch)
  const behind = bearingToOffset(camera.bearingDeg + 180, horizontalM)
  const lat = camera.target.lat + (behind.north / METERS_PER_DEG_LAT)
  const lng = camera.target.lng + (behind.east / (METERS_PER_DEG_LAT * Math.cos(camera.target.lat * DEG)))
  return {
    lng,
    lat,
    altitudeM: groundAltitudeM + (camera.distanceM * Math.cos(pitch)),
    bearingDeg: camera.bearingDeg,
    pitchDeg: camera.pitchDeg + camera.aimOffsetDeg,
  }
}

/**
 * Factor for line widths so they look the same at any altitude.
 *
 * The map center stays at sea level (`centerClampedToGround: false`), so MapLibre sizes lines for the distance from the
 * camera down to sea level. The terrain they are draped on is closer than that, which magnified them: up to 11x at 5000 m.
 */
export function lineWidthScale(cameraAltitudeM: number, groundAltitudeM: number): number {
  if (groundAltitudeM <= 0 || cameraAltitudeM <= groundAltitudeM) {
    return 1
  }
  return (cameraAltitudeM - groundAltitudeM) / cameraAltitudeM
}
