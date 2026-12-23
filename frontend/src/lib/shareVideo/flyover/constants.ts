import type { FlyoverCameraDistance, FlyoverPartId, FlyoverPartSeconds } from '../types'

/** Fixed length (seconds) of every part except the travel, which takes the rest of the video. */
export const FLYOVER_INTRO_SECONDS = 2
export const FLYOVER_OUTRO_SECONDS = 2.5
/** Tilting the camera to a top-down view with the route centered. */
export const FLYOVER_FLAT_TRANSITION_SECONDS = 1.5
/** How long the finished top-down view stays still at the end. */
export const FLYOVER_FLAT_HOLD_SECONDS = 3
/** If the travel would get shorter than this, the four fixed parts are shortened proportionally. */
export const FLYOVER_MIN_TRAVEL_SECONDS = 6

/** Default length of every part around the travel. */
export const FLYOVER_DEFAULT_PART_SECONDS: Readonly<FlyoverPartSeconds> = {
  intro: FLYOVER_INTRO_SECONDS,
  outro: FLYOVER_OUTRO_SECONDS,
  flat: FLYOVER_FLAT_TRANSITION_SECONDS,
  hold: FLYOVER_FLAT_HOLD_SECONDS,
}
/** Range (seconds) the user may pick for each part; leaving a part out is a separate switch. */
export const FLYOVER_PART_RANGES: Record<FlyoverPartId, { min: number; max: number; }> = {
  intro: {
    min: 1,
    max: 6,
  },
  outro: {
    min: 1,
    max: 6,
  },
  flat: {
    min: 1,
    max: 4,
  },
  hold: {
    min: 1,
    max: 8,
  },
}
export const FLYOVER_PART_STEP_SECONDS = 0.5

/** Length of the overlay's closing swap (live values → totals) when there is no outro to carry it. */
export const FLYOVER_CLOSING_MAX_SECONDS = 2.5
/** With nothing after the travel, the swap starts this long before the end of the video... */
export const FLYOVER_CLOSING_TAIL_SECONDS = 2
/** ...and everything is final this long before the end, so the last frames show the finished state. */
export const FLYOVER_CLOSING_REST_SECONDS = 0.5

/** Video length range (seconds) the user can pick. */
export const FLYOVER_DURATION_SECONDS = {
  min: 15,
  max: 120,
  step: 1,
  marks: [15, 30, 60, 90, 120],
} as const

/** Default length = fixed parts + route distance (km) * this many seconds. Tune this to taste. */
export const FLYOVER_SECONDS_PER_KM = 1.5

/** Camera pitch (degrees from straight down) at the start and end of each part. */
export const FLYOVER_PITCH = {
  introStart: 40,
  follow: 65,
  outroEnd: 45,
  /** Top-down. */
  flat: 0,
} as const

/** Range (degrees from straight down) the user may pick for the travel's follow pitch; absent = `FLYOVER_PITCH.follow`. */
export const FLYOVER_FOLLOW_PITCH_RANGE = {
  min: 40,
  max: 75,
} as const

/**
 * Sky and horizon fog, for templates that let the user pick the pitch and for flat maps. Colors belong to the video
 * picture, so they do not follow the UI theme.
 */
export const FLYOVER_SKY = {
  'sky-color': '#7fb0e0',
  'horizon-color': '#dce9f4',
  'fog-color': '#cbd9e6',
  'sky-horizon-blend': 0.8,
  'horizon-fog-blend': 0.6,
  'fog-ground-blend': 0.6,
  'atmosphere-blend': 0,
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

/** Extra far: at least this multiple of the standard distance... */
export const FLYOVER_EXTRA_FAR_MULTIPLIER = 3
/** ...and never closer than this (meters), so short routes can still be seen from a distance. */
export const FLYOVER_EXTRA_FAR_MIN_DISTANCE_M = 3500
/** Far never gets closer than this (meters) either. */
export const FLYOVER_FAR_MIN_DISTANCE_M = 1500

export const FLYOVER_DISTANCE_FACTORS: Record<FlyoverCameraDistance, number> = {
  near: 0.6,
  standard: 1,
  far: 1.6,
  extraFar: FLYOVER_EXTRA_FAR_MULTIPLIER,
}

/** Lower bound per preset (meters); absent = none. */
export const FLYOVER_DISTANCE_MINIMUMS: Partial<Record<FlyoverCameraDistance, number>> = {
  far: FLYOVER_FAR_MIN_DISTANCE_M,
  extraFar: FLYOVER_EXTRA_FAR_MIN_DISTANCE_M,
}

/** Extra room around the route in the top-down shot. */
export const FLYOVER_FLAT_MARGIN = 1.2

/** Extra room around the route in the panorama shot. */
export const FLYOVER_PANORAMA_MARGIN = 1.2
/** The panorama is never closer than this multiple of the follow distance. */
export const FLYOVER_PANORAMA_MIN_FOLLOW_RATIO = 1.5

/** Time step of the precomputed (rate-limited) bearing table. */
export const FLYOVER_BEARING_STEP_MS = 5

export const FLYOVER_DEFAULT_CAMERA_DISTANCE: FlyoverCameraDistance = 'standard'

/** Vertical field of view of MapLibre's camera (fixed in the library), radians. */
export const MAP_VERTICAL_FOV_RAD = 2 * Math.atan(1 / 3)

/** Terrain sampling for the camera (see demSampler): highest zoom, tile budget and margin around the route. */
export const FLYOVER_DEM_MAX_ZOOM = 12
export const FLYOVER_DEM_MAX_TILES = 30
/** Terrain is fetched this far (meters) around the route: the camera trails behind and looks ahead of it. */
export const FLYOVER_DEM_MARGIN_M = 6000

/** Terrain occlusion avoidance: the pitch may drop (camera rises) down to this while following. */
export const FLYOVER_PITCH_MIN = 40
export const FLYOVER_PITCH_SEARCH_STEP = 2.5
/** The line of sight must stay this far (meters, exaggerated terrain) above the ground. */
export const FLYOVER_OCCLUSION_CLEARANCE_M = 15
export const FLYOVER_OCCLUSION_RAY_SAMPLES = 20
/** Route points (offsets along the route, as multiples of the follow distance) that must stay visible: behind, at and ahead of the moving point. */
export const FLYOVER_OCCLUSION_ROUTE_OFFSETS = [-0.6, -0.3, 0, 0.5, 1] as const
/** The required pitch is evaluated on this time grid, then the minimum over +-LEAD is taken (so the camera rises early) and smoothed with sigma = LEAD / 3. */
export const FLYOVER_OCCLUSION_GRID_MS = 100
export const FLYOVER_OCCLUSION_LEAD_SECONDS = 1.5

/** Where the moving point sits on screen while following (0 = top, 1 = bottom). */
export const FLYOVER_MARKER_SCREEN_Y = 0.65

/** The moving point fades out while terrain hides it (clearance is smaller than for the camera), smoothed over this time. */
export const FLYOVER_MARKER_CLEARANCE_M = 5
export const FLYOVER_MARKER_FADE_GRID_MS = 50
export const FLYOVER_MARKER_FADE_SIGMA_SECONDS = 0.2

/**
 * Vertical damping of the look-at height. The DEM is sampled along the route, and the route is flown at a
 * constant ground speed, so a steep ridge or valley wall turns into tens of meters of camera rise per frame.
 * The height is smoothed over time (Gaussian sigma), then follows the smoothed value with limited speed and acceleration.
 */
export const FLYOVER_ALTITUDE_DAMP_SIGMA_SECONDS = 0.6
/** The follower closes the gap to the smoothed height in about this long (before the speed / acceleration caps). */
export const FLYOVER_ALTITUDE_FOLLOW_SECONDS = 0.4
export const FLYOVER_MAX_VERTICAL_SPEED_MPS = 120
export const FLYOVER_MAX_VERTICAL_ACCEL_MPS2 = 240
/** The damped height is precomputed on this time grid (finer than a video frame). */
export const FLYOVER_ALTITUDE_DAMP_GRID_MS = 20
/** The follow pitch may not change faster than this (degrees per second of video); applied both ways so the camera starts rising early. */
export const FLYOVER_MAX_PITCH_RATE_DEG_PER_SEC = 20
/** Gaussian sigma (seconds) that rounds off the corners left by the pitch rate limiter. */
export const FLYOVER_PITCH_ROUND_SECONDS = 0.5

/**
 * Preview preload: on a map of its own (see the renderer) the camera path is walked every PRELOAD_STEP_MS of video time and each stop waits for its tiles
 * (at most PRELOAD_POINT_TIMEOUT_MS), so playback does not stutter on tiles that were not there yet.
 */
export const FLYOVER_PRELOAD_STEP_MS = 500
export const FLYOVER_PRELOAD_POINT_TIMEOUT_MS = 2000

/** Stats the broadcast stats bar fits (it is a single row); the template's stats picker is limited to this. */
export const FLYOVER_BROADCAST_MAX_STATS = 3

/**
 * Route line widths are designed for a 1920 px tall 9:16 frame, then scaled with the real canvas height and the camera's
 * height above ground. Other frame shapes pass the height a 9:16 frame of the same pixels per unit would have.
 */
export const FLYOVER_LINE_REFERENCE_HEIGHT = 1920
