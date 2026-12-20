import { describe, expect, it } from 'vitest'
import { FLYOVER_MAX_TURN_DEG_PER_SEC, FLYOVER_PHASES } from './constants'
import { createFlyoverCamera, travelProgress } from './flyoverCamera'
import { toLocal } from './geo'
import { toCameraPose } from './mapCamera'
import type { FlyoverTrackPoint } from './route'

const DURATION_MS = 15_000
const FRAME_MS = 1000 / 30
const ASPECT = 9 / 16

/** A winding climb heading roughly north-east, ~6 km long. */
function makeTrack(): FlyoverTrackPoint[] {
  const points: FlyoverTrackPoint[] = []
  for (let i = 0; i <= 300; i++) {
    points.push({
      lat: 24 + (i * 0.00018),
      lng: 121 + (i * 0.00012) + (Math.sin(i / 20) * 0.0015),
      altitudeM: 1000 + (i * 4),
    })
  }
  return points
}

/** Heads north overall but switchbacks east / west every ~80 m. */
function makeZigzagTrack(): FlyoverTrackPoint[] {
  const points: FlyoverTrackPoint[] = []
  const lngPerM = 1 / (111_195 * Math.cos(24 * Math.PI / 180))
  const latPerM = 1 / 111_195
  let y = 0
  for (let leg = 0; leg < 60; leg++) {
    const fromX = leg % 2 === 0 ? -60 : 60
    const toX = -fromX
    for (let k = 0; k <= 10; k++) {
      // Legs are mostly sideways; each leg also gains a little northing.
      points.push({
        lat: 24 + ((y + (k * 2)) * latPerM),
        lng: 121 + ((fromX + (((toX - fromX) * k) / 10)) * lngPerM),
        altitudeM: 800 + (leg * 6),
      })
    }
    y += 20
  }
  return points
}

function angleDiff(a: number, b: number): number {
  return ((((a - b) % 360) + 540) % 360) - 180
}

function sampleFrames(camera: ReturnType<typeof createFlyoverCamera>) {
  const frames = []
  for (let t = 0; t <= DURATION_MS; t += FRAME_MS) {
    frames.push({
      t,
      ...camera.frameAt(t) 
    })
  }
  return frames
}

describe('createFlyoverCamera', () => {
  const track = makeTrack()
  const camera = createFlyoverCamera(track, {
    durationMs: DURATION_MS,
    aspect: ASPECT 
  })

  it('is deterministic', () => {
    const again = createFlyoverCamera(track, {
      durationMs: DURATION_MS,
      aspect: ASPECT 
    })
    for (const t of [0, 1234, 5000, 9999, 14_000, DURATION_MS]) {
      expect(again.frameAt(t)).toEqual(camera.frameAt(t))
    }
    // Order of evaluation does not matter either.
    const first = camera.frameAt(7000)
    camera.frameAt(100)
    expect(camera.frameAt(7000)).toEqual(first)
  })

  it('opens on the panorama over the route center', () => {
    const { camera: shot, progress } = camera.frameAt(0)
    expect(progress).toBe(0)
    expect(shot.distanceM).toBeCloseTo(camera.panoramaDistanceM)
    expect(shot.distanceM).toBeGreaterThan(camera.followDistanceM)
    expect(shot.target.lng).toBeCloseTo(camera.route.center.lng, 9)
    expect(shot.target.lat).toBeCloseTo(camera.route.center.lat, 9)
    expect(shot.pitchDeg).toBeCloseTo(40)
  })

  it('starts following at the track start and ends on the panorama again', () => {
    const introEnd = DURATION_MS * FLYOVER_PHASES.intro
    const { camera: start } = camera.frameAt(introEnd)
    expect(start.target.lng).toBeCloseTo(track[0].lng, 5)
    expect(start.target.lat).toBeCloseTo(track[0].lat, 5)
    expect(start.distanceM).toBeCloseTo(camera.followDistanceM)
    expect(start.pitchDeg).toBeCloseTo(60)

    const last = camera.frameAt(DURATION_MS)
    expect(last.progress).toBe(1)
    expect(last.camera.distanceM).toBeCloseTo(camera.panoramaDistanceM)
    expect(last.camera.target.lng).toBeCloseTo(camera.route.center.lng, 9)
    expect(last.camera.pitchDeg).toBeCloseTo(45)

    const travelEnd = DURATION_MS * (FLYOVER_PHASES.intro + FLYOVER_PHASES.travel)
    const { camera: finish } = camera.frameAt(travelEnd)
    expect(finish.target.lng).toBeCloseTo(track[track.length - 1].lng, 5)
    expect(finish.target.lat).toBeCloseTo(track[track.length - 1].lat, 5)
  })

  it('advances by distance at constant speed between the speed ramps', () => {
    const introEnd = DURATION_MS * FLYOVER_PHASES.intro
    const travelMs = DURATION_MS * FLYOVER_PHASES.travel
    const at = (tau: number) => camera.frameAt(introEnd + (travelMs * tau)).progress
    expect(at(0.3) - at(0.2)).toBeCloseTo(at(0.7) - at(0.6), 6)
    expect(at(1)).toBeCloseTo(1)
    expect(travelProgress(0)).toBe(0)
    expect(travelProgress(1)).toBeCloseTo(1)
  })

  it('moves smoothly across the phase boundaries (1/30 s sampling)', () => {
    const frames = sampleFrames(camera)
    const steps = frames.slice(1).map((frame, i) => {
      const prev = frames[i]
      const a = toLocal(prev.camera.target.lat, prev.camera.target.lng, camera.route.frame)
      const b = toLocal(frame.camera.target.lat, frame.camera.target.lng, camera.route.frame)
      return {
        t: frame.t,
        move: Math.hypot(b.x - a.x, b.y - a.y),
        turn: Math.abs(angleDiff(frame.camera.bearingDeg, prev.camera.bearingDeg)),
        zoom: Math.abs(Math.log(frame.camera.distanceM / prev.camera.distanceM)),
        pitch: Math.abs(frame.camera.pitchDeg - prev.camera.pitchDeg),
      }
    })
    const maxMove = Math.max(...steps.map(s => s.move))
    const boundaries = [FLYOVER_PHASES.intro, FLYOVER_PHASES.intro + FLYOVER_PHASES.travel].map(share => share * DURATION_MS)

    for (const boundary of boundaries) {
      const around = steps.filter(s => Math.abs(s.t - boundary) <= FRAME_MS * 3)
      expect(around.length).toBeGreaterThan(0)
      for (let i = 1; i < around.length; i++) {
        // Speed changes by far less than the peak speed between neighbouring frames (no jump).
        expect(Math.abs(around[i].move - around[i - 1].move)).toBeLessThan(maxMove * 0.05)
        expect(Math.abs(around[i].zoom - around[i - 1].zoom)).toBeLessThan(0.01)
        expect(Math.abs(around[i].pitch - around[i - 1].pitch)).toBeLessThan(0.3)
      }
    }
    const maxTurnPerFrame = (FLYOVER_MAX_TURN_DEG_PER_SEC / 30) + 1e-6
    for (const step of steps) {
      expect(step.turn).toBeLessThanOrEqual(maxTurnPerFrame)
    }
    // The wanted bearing itself is continuous at the boundaries, so the limiter never saturates there.
    for (const boundary of boundaries) {
      const near = steps.filter(s => Math.abs(s.t - boundary) <= FRAME_MS * 3)
      for (const step of near) {
        expect(step.turn).toBeLessThan(maxTurnPerFrame)
      }
    }
  })

  it('orbits clockwise during the outro', () => {
    const travelEnd = DURATION_MS * (FLYOVER_PHASES.intro + FLYOVER_PHASES.travel)
    const before = camera.frameAt(travelEnd).camera.bearingDeg
    const after = camera.frameAt(DURATION_MS).camera.bearingDeg
    const turned = ((after - before) + 360) % 360
    expect(turned).toBeGreaterThan(25)
    expect(turned).toBeLessThan(50)
  })

  it('scales the follow distance with the camera distance preset', () => {
    const make = (cameraDistance: 'near' | 'standard' | 'far') => createFlyoverCamera(track, {
      durationMs: DURATION_MS,
      aspect: ASPECT,
      cameraDistance 
    }).followDistanceM
    expect(make('near')).toBeLessThan(make('standard'))
    expect(make('far')).toBeGreaterThan(make('standard'))
    expect(make('far') / make('standard')).toBeCloseTo(1.6)
  })

  it('survives a single-point track', () => {
    const single = createFlyoverCamera([track[0]], {
      durationMs: DURATION_MS,
      aspect: ASPECT 
    })
    const { camera: shot } = single.frameAt(8000)
    expect(Number.isFinite(shot.distanceM)).toBe(true)
    expect(Number.isFinite(shot.bearingDeg)).toBe(true)
  })
})

describe('switchback smoothing', () => {
  it('keeps the camera bearing far steadier than the per-point direction', () => {
    const zigzag = createFlyoverCamera(makeZigzagTrack(), {
      durationMs: DURATION_MS,
      aspect: ASPECT 
    })
    const introEnd = DURATION_MS * FLYOVER_PHASES.intro
    const travelEnd = DURATION_MS * (FLYOVER_PHASES.intro + FLYOVER_PHASES.travel)
    const bearings: number[] = []
    for (let t = introEnd; t <= travelEnd; t += FRAME_MS) {
      bearings.push(angleDiff(zigzag.frameAt(t).camera.bearingDeg, 0))
    }
    const stdDev = (values: number[]) => {
      const mean = values.reduce((a, b) => a + b, 0) / values.length
      return Math.sqrt(values.reduce((sum, v) => sum + ((v - mean) ** 2), 0) / values.length)
    }
    const pointwise = zigzag.route.rawSegmentHeadings.map(h => angleDiff(h, 0))
    expect(stdDev(pointwise)).toBeGreaterThan(40)
    expect(stdDev(bearings)).toBeLessThan(stdDev(pointwise) / 4)
    // And the camera faces the overall direction (north), not a switchback leg.
    const mean = bearings.reduce((a, b) => a + b, 0) / bearings.length
    expect(Math.abs(mean)).toBeLessThan(25)
  })
})

describe('toCameraPose', () => {
  const target = {
    lng: 121,
    lat: 24,
    altM: 2000 
  }

  it('places the camera behind and above the target', () => {
    // Facing north at 60° pitch: the camera is south of the target and cos(60°) * d higher.
    const pose = toCameraPose({
      target,
      distanceM: 1000,
      bearingDeg: 0,
      pitchDeg: 60 
    }, 3000)
    expect(pose.lng).toBeCloseTo(121, 9)
    expect(pose.lat).toBeLessThan(24)
    const southM = (24 - pose.lat) * 111_195
    expect(southM).toBeCloseTo(1000 * Math.sin(Math.PI / 3), 0)
    expect(pose.altitudeM).toBeCloseTo((2000 * 1.5) + 500, 6)
    expect(pose.bearingDeg).toBe(0)
    expect(pose.pitchDeg).toBe(60)
  })

  it('moves the camera to the west when facing east', () => {
    const pose = toCameraPose({
      target,
      distanceM: 1000,
      bearingDeg: 90,
      pitchDeg: 45 
    }, 2000)
    expect(pose.lng).toBeLessThan(121)
    expect(pose.lat).toBeCloseTo(24, 6)
  })

  it('looks straight down from above the target at pitch 0', () => {
    const pose = toCameraPose({
      target,
      distanceM: 800,
      bearingDeg: 123,
      pitchDeg: 0 
    }, 2000)
    expect(pose.lng).toBeCloseTo(121, 9)
    expect(pose.lat).toBeCloseTo(24, 9)
    expect(pose.altitudeM).toBeCloseTo(2800, 6)
  })
})
