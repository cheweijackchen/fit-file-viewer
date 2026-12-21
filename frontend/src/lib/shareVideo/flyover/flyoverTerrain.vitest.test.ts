import { describe, expect, it } from 'vitest'
import {
  FLYOVER_MARKER_SCREEN_Y,
  FLYOVER_MAX_VERTICAL_ACCEL_MPS2,
  FLYOVER_MAX_VERTICAL_SPEED_MPS,
  FLYOVER_PITCH,
  FLYOVER_PITCH_MIN,
  MAP_VERTICAL_FOV_RAD,
} from './constants'
import type { ElevationSampler } from './demSampler'
import { createFlyoverCamera, type FlyoverFrame } from './flyoverCamera'
import { computeFlyoverSegments } from './flyoverTimeline'
import { createLocalFrame, toLocal } from './geo'
import { toCameraPose } from './mapCamera'
import type { FlyoverTrackPoint } from './route'

const DURATION_MS = 40_000
const FRAME_MS = 1000 / 30
const SEGMENTS = computeFlyoverSegments(DURATION_MS)
const TAN_HALF = Math.tan(MAP_VERTICAL_FOV_RAD / 2)
const DEG = Math.PI / 180
const LAT0 = 24
const LNG0 = 121
const M_PER_DEG = 111_195

/** Straight route heading north, 6 km, over flat ground. */
const track: FlyoverTrackPoint[] = Array.from({ length: 301 }, (_, i) => ({
  lat: LAT0 + ((i * 20) / M_PER_DEG),
  lng: LNG0,
  altitudeM: 0,
}))

/** A ridge across the route (a wall `thickM` thick, `heightM` high) `alongM` meters from the route start. */
function ridge(alongM: number, heightM: number, thickM = 40): ElevationSampler {
  return (lng, lat) => {
    const north = (lat - LAT0) * M_PER_DEG
    return north >= alongM && north <= alongM + thickM && Math.abs(lng - LNG0) < 0.05 ? heightM : 0
  }
}

const flat: ElevationSampler = () => 0

function build(terrain: ElevationSampler | null) {
  return createFlyoverCamera(track, {
    durationMs: DURATION_MS,
    aspect: 9 / 16,
    terrain 
  })
}

function travelFrames(camera: ReturnType<typeof build>): { t: number; frame: FlyoverFrame; }[] {
  const frames = []
  for (let t = SEGMENTS.introEnd; t <= SEGMENTS.travelEnd; t += FRAME_MS) {
    frames.push({
      t,
      frame: camera.frameAt(t) 
    })
  }
  return frames
}

describe('terrain occlusion avoidance', () => {
  it('keeps the follow pitch when nothing is in the way', () => {
    const camera = build(flat)
    for (const { frame } of travelFrames(camera)) {
      expect(frame.camera.pitchDeg).toBeCloseTo(FLYOVER_PITCH.follow, 9)
      expect(frame.markerAlpha).toBe(1)
    }
  })

  it('does not change anything without terrain data', () => {
    for (const { frame } of travelFrames(build(null))) {
      expect(frame.camera.pitchDeg).toBe(FLYOVER_PITCH.follow)
      expect(frame.groundFromTerrain).toBe(false)
    }
  })

  const camera = build(ridge(2500, 120))
  const frames = travelFrames(camera)

  it('raises the camera before a ridge that would hide the route, within the pitch limits', () => {
    const pitches = frames.map(f => f.frame.camera.pitchDeg)
    expect(Math.min(...pitches)).toBeLessThan(FLYOVER_PITCH.follow - 1)
    expect(Math.min(...pitches)).toBeGreaterThanOrEqual(FLYOVER_PITCH_MIN)
    // Starts and ends at the normal follow pitch, away from the ridge.
    expect(pitches[0]).toBeCloseTo(FLYOVER_PITCH.follow, 6)
    expect(pitches[pitches.length - 1]).toBeCloseTo(FLYOVER_PITCH.follow, 6)
  })

  it('leaves a clear line of sight to the moving point wherever the pitch was not pinned at its limit', () => {
    for (const { frame } of frames) {
      if (frame.camera.pitchDeg <= FLYOVER_PITCH_MIN + 0.5) {
        continue
      }
      const pose = toCameraPose(frame.camera, frame.camera.target.altM)
      expect(camera.isClear(pose, frame.camera.target, 5)).toBe(true)
    }
  })

  it('changes the pitch smoothly at 1/30 s sampling', () => {
    for (let i = 1; i < frames.length; i++) {
      expect(Math.abs(frames[i].frame.camera.pitchDeg - frames[i - 1].frame.camera.pitchDeg)).toBeLessThan(0.75)
    }
    // And meets the intro / outro without a jump.
    const before = camera.frameAt(SEGMENTS.introEnd - 1).camera.pitchDeg
    const after = camera.frameAt(SEGMENTS.introEnd + 1).camera.pitchDeg
    expect(Math.abs(after - before)).toBeLessThan(0.5)
    const exitBefore = camera.frameAt(SEGMENTS.travelEnd - 1).camera.pitchDeg
    const exitAfter = camera.frameAt(SEGMENTS.travelEnd + 1).camera.pitchDeg
    expect(Math.abs(exitAfter - exitBefore)).toBeLessThan(0.5)
  })

  it('is deterministic', () => {
    const again = build(ridge(2500, 120))
    for (const t of [0, 9000, 16_000, 20_000, 26_000, DURATION_MS]) {
      expect(again.frameAt(t)).toEqual(camera.frameAt(t))
    }
  })
})

describe('moving point', () => {
  it('sits in the lower part of the frame while following', () => {
    const camera = build(flat)
    const local = createLocalFrame(LAT0, LNG0)
    for (const { frame } of travelFrames(camera)) {
      const pose = toCameraPose(frame.camera, frame.camera.target.altM)
      const camera2d = toLocal(pose.lat, pose.lng, local)
      const target2d = toLocal(frame.camera.target.lat, frame.camera.target.lng, local)
      const horizontal = Math.hypot(target2d.x - camera2d.x, target2d.y - camera2d.y)
      const vertical = pose.altitudeM - frame.camera.target.altM
      const pitchToTarget = Math.atan2(horizontal, vertical) / DEG
      const y = 0.5 + (Math.tan((pose.pitchDeg - pitchToTarget) * DEG) / (2 * TAN_HALF))
      expect(y).toBeGreaterThan(0.6)
      expect(y).toBeLessThan(0.7)
      expect(y).toBeCloseTo(FLYOVER_MARKER_SCREEN_Y, 3)
    }
  })

  it('moves to the lower position without a jump at the intro and outro boundaries', () => {
    const camera = build(flat)
    const aim = (t: number) => camera.frameAt(t).camera.aimOffsetDeg
    expect(aim(0)).toBe(0)
    expect(Math.abs(aim(SEGMENTS.introEnd + 1) - aim(SEGMENTS.introEnd - 1))).toBeLessThan(0.05)
    expect(Math.abs(aim(SEGMENTS.travelEnd + 1) - aim(SEGMENTS.travelEnd - 1))).toBeLessThan(0.05)
    expect(aim(DURATION_MS)).toBe(0)
  })

  it('fades out smoothly while a ridge hides it and is fully visible otherwise', () => {
    const hidden = build(ridge(2500, 3000, 400))
    const alphas = travelFrames(hidden).map(f => f.frame.markerAlpha)
    expect(Math.min(...alphas)).toBeLessThan(0.2)
    expect(alphas[0]).toBe(1)
    for (let i = 1; i < alphas.length; i++) {
      expect(Math.abs(alphas[i] - alphas[i - 1])).toBeLessThan(0.25)
      expect(alphas[i]).toBeGreaterThanOrEqual(0)
      expect(alphas[i]).toBeLessThanOrEqual(1)
    }
    expect(build(flat).frameAt(20_000).markerAlpha).toBe(1)
  })
})

describe('vertical damping', () => {
  // A steep wall: the ground jumps 800 m within the route's own 40 m resolution.
  const camera = build(ridge(2500, 800, 300))
  const heights: number[] = []
  const pitches: number[] = []
  for (let t = 0; t <= DURATION_MS; t += FRAME_MS) {
    const { camera: c } = camera.frameAt(t)
    heights.push(c.target.altM)
    pitches.push(c.pitchDeg)
  }
  const perFrame = (values: number[]) => values.slice(1).map((v, i) => v - values[i])
  const speedPerFrame = perFrame(heights)
  const accelPerFrame = perFrame(speedPerFrame)

  it('limits how fast the look-at height changes between frames', () => {
    const limit = (FLYOVER_MAX_VERTICAL_SPEED_MPS / 30) * 1.05
    // The intro / outro are plain eased moves; the limit applies to the travel and after.
    const from = Math.floor(SEGMENTS.introEnd / FRAME_MS)
    expect(Math.max(...speedPerFrame.slice(from).map(Math.abs))).toBeLessThan(limit)
  })

  it('limits the vertical acceleration (no sudden jerks)', () => {
    const limit = (FLYOVER_MAX_VERTICAL_ACCEL_MPS2 / 900) * 1.2
    const from = Math.floor(SEGMENTS.introEnd / FRAME_MS) + 1
    expect(Math.max(...accelPerFrame.slice(from).map(Math.abs))).toBeLessThan(limit)
  })

  it('still follows the ground and stays deterministic', () => {
    const travelEnd = Math.floor(SEGMENTS.travelEnd / FRAME_MS)
    expect(Math.max(...heights.slice(0, travelEnd))).toBeGreaterThan(300)
    expect(build(ridge(2500, 800, 300)).frameAt(17_000)).toEqual(camera.frameAt(17_000))
  })

  it('changes the pitch gently', () => {
    const from = Math.floor(SEGMENTS.introEnd / FRAME_MS)
    const to = Math.floor(SEGMENTS.travelEnd / FRAME_MS)
    expect(Math.max(...perFrame(pitches.slice(from, to)).map(Math.abs))).toBeLessThan(0.75)
  })
})
