import type { FlyoverCameraDistance } from '../types'

/** Share of the video length spent on each part; they sum to 1. */
export const FLYOVER_PHASES = {
  intro: 0.12,
  travel: 0.7,
  outro: 0.18,
} as const

/** Camera pitch (degrees from straight down) at the start and end of each part. */
export const FLYOVER_PITCH = {
  introStart: 40,
  follow: 60,
  outroEnd: 45,
} as const

/** The outro slowly orbits this many degrees (clockwise) around the whole route. */
export const FLYOVER_OUTRO_ORBIT_DEG = 40

/** Upper bound of how fast the bearing may change in video time. */
export const FLYOVER_MAX_TURN_DEG_PER_SEC = 30

/** Share of the travel time at each end spent ramping the speed up / down. */
export const FLYOVER_SPEED_RAMP = 0.05

/** Heading = direction towards the point this far ahead (share of the route, with a floor in meters). */
export const FLYOVER_LOOK_AHEAD_RATIO = 0.04
export const FLYOVER_LOOK_AHEAD_MIN_M = 200

/** Gaussian window (share of the route length) smoothing the heading; sigma = window / 4. */
export const FLYOVER_HEADING_SMOOTH_RATIO = 0.08
/** Same for the altitude profile. */
export const FLYOVER_ALTITUDE_SMOOTH_RATIO = 0.02

/** Number of equally spaced samples the route is resampled into. */
export const FLYOVER_ROUTE_SAMPLES = 400

/** Follow distance (camera to target) = clamp(route length * ratio, min, max) * preset factor. */
export const FLYOVER_FOLLOW_DISTANCE = {
  ratio: 0.08,
  minM: 400,
  maxM: 3000,
} as const

export const FLYOVER_DISTANCE_FACTORS: Record<FlyoverCameraDistance, number> = {
  near: 0.6,
  standard: 1,
  far: 1.6,
}

/** Extra room around the route in the panorama shot. */
export const FLYOVER_PANORAMA_MARGIN = 1.2
/** The panorama is never closer than this multiple of the follow distance. */
export const FLYOVER_PANORAMA_MIN_FOLLOW_RATIO = 1.5

/** Time step of the precomputed (rate-limited) bearing table. */
export const FLYOVER_BEARING_STEP_MS = 5

export const FLYOVER_DEFAULT_CAMERA_DISTANCE: FlyoverCameraDistance = 'standard'

/** Vertical field of view of MapLibre's camera (fixed in the library), radians. */
export const MAP_VERTICAL_FOV_RAD = 2 * Math.atan(1 / 3)
