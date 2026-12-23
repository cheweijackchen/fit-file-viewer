import { describe, expect, it } from 'vitest'
import { FLYOVER_FLAT_HOLD_SECONDS, FLYOVER_MAX_TURN_DEG_PER_SEC, FLYOVER_PITCH, FLYOVER_PITCH_MIN, MAP_VERTICAL_FOV_RAD } from './constants'
import { createFlyoverCamera, travelProgress } from './flyoverCamera'
import { computeFlyoverSegments, getFlyoverDefaultDurationMs } from './flyoverTimeline'
import { toLocal } from './geo'
import { toCameraPose } from './mapCamera'
import type { FlyoverTrackPoint } from './route'

const DURATION_MS = 30_000
const SEGMENTS = computeFlyoverSegments(DURATION_MS)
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

/** A straight route of `km` kilometers heading north. */
function makeLongTrack(km: number): FlyoverTrackPoint[] {
  return Array.from({ length: 201 }, (_, i) => ({
    lat: 24 + (((i / 200) * km * 1000) / 111_195),
    lng: 121,
    altitudeM: 0,
  }))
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
    for (const t of [0, 1234, 5000, 9999, 24_000, DURATION_MS]) {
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
    const { camera: start } = camera.frameAt(SEGMENTS.introEnd)
    expect(start.target.lng).toBeCloseTo(track[0].lng, 5)
    expect(start.target.lat).toBeCloseTo(track[0].lat, 5)
    expect(start.distanceM).toBeCloseTo(camera.followDistanceM)
    expect(start.pitchDeg).toBeCloseTo(FLYOVER_PITCH.follow)

    const panorama = camera.frameAt(SEGMENTS.outroEnd)
    expect(panorama.progress).toBe(1)
    expect(panorama.camera.distanceM).toBeCloseTo(camera.panoramaDistanceM)
    expect(panorama.camera.target.lng).toBeCloseTo(camera.route.center.lng, 9)
    expect(panorama.camera.pitchDeg).toBeCloseTo(45)

    const { camera: finish } = camera.frameAt(SEGMENTS.travelEnd)
    expect(finish.target.lng).toBeCloseTo(track[track.length - 1].lng, 5)
    expect(finish.target.lat).toBeCloseTo(track[track.length - 1].lat, 5)
  })

  it('advances by distance at constant speed between the speed ramps', () => {
    const travelMs = SEGMENTS.travelEnd - SEGMENTS.introEnd
    const at = (tau: number) => camera.frameAt(SEGMENTS.introEnd + (travelMs * tau)).progress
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
    const boundaries = [SEGMENTS.introEnd, SEGMENTS.travelEnd, SEGMENTS.outroEnd]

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
    // The turn back to north (after the outro) is an eased shortest rotation, not rate limited.
    for (const step of steps.filter(s => s.t <= SEGMENTS.outroEnd)) {
      expect(step.turn).toBeLessThanOrEqual(maxTurnPerFrame)
    }
    // The wanted bearing itself is continuous at the boundaries, so the limiter never saturates there.
    for (const boundary of boundaries.slice(0, 2)) {
      const near = steps.filter(s => Math.abs(s.t - boundary) <= FRAME_MS * 3)
      for (const step of near) {
        expect(step.turn).toBeLessThan(maxTurnPerFrame)
      }
    }
  })

  it('ends top-down, facing north, with the whole route centered in the frame and holding still', () => {
    const last = camera.frameAt(DURATION_MS).camera
    expect(last.pitchDeg).toBeCloseTo(0, 9)
    expect(last.bearingDeg).toBeCloseTo(0, 9)
    expect(last.target.lng).toBeCloseTo(camera.route.center.lng, 9)
    expect(last.target.lat).toBeCloseTo(camera.route.center.lat, 9)
    expect(last.distanceM).toBeCloseTo(camera.flatDistanceM)
    // Every route point lies inside the 9:16 view (half extents at the target distance).
    const tanHalf = Math.tan(MAP_VERTICAL_FOV_RAD / 2)
    const halfHeight = last.distanceM * tanHalf
    const halfWidth = halfHeight * ASPECT
    for (const p of camera.route.samples) {
      expect(Math.abs(p.x)).toBeLessThan(halfWidth)
      expect(Math.abs(p.y)).toBeLessThan(halfHeight)
    }
    // Hold: nothing moves for the whole hold time.
    const holdStart = DURATION_MS - (FLYOVER_FLAT_HOLD_SECONDS * 1000)
    expect(camera.frameAt(holdStart)).toEqual(camera.frameAt(DURATION_MS))
    expect(camera.frameAt(holdStart + 1000)).toEqual(camera.frameAt(DURATION_MS))
  })

  it('turns back to north the short way', () => {
    const before = camera.frameAt(SEGMENTS.outroEnd).camera.bearingDeg
    const mid = camera.frameAt((SEGMENTS.outroEnd + SEGMENTS.flatTransitionEnd) / 2).camera.bearingDeg
    const half = Math.abs(angleDiff(mid, before))
    const full = Math.abs(angleDiff(0, before))
    expect(half).toBeCloseTo(full / 2, 3)
  })

  it('orbits clockwise during the outro', () => {
    const before = camera.frameAt(SEGMENTS.travelEnd).camera.bearingDeg
    const after = camera.frameAt(SEGMENTS.outroEnd).camera.bearingDeg
    const turned = ((after - before) + 360) % 360
    expect(turned).toBeGreaterThan(25)
    expect(turned).toBeLessThan(50)
  })

  it('scales the follow distance with the camera distance preset', () => {
    const make = (cameraDistance: 'near' | 'standard' | 'far' | 'extraFar', track = makeTrack()) => createFlyoverCamera(track, {
      durationMs: DURATION_MS,
      aspect: ASPECT,
      cameraDistance 
    }).followDistanceM
    // ~40 km: standard is capped at 3000 m, far = 4800 m, extra far = 9000 m.
    const long = makeLongTrack(40)
    expect(make('standard', long)).toBeCloseTo(3000, 0)
    expect(make('near', long)).toBeCloseTo(1800, 0)
    expect(make('far', long)).toBeCloseTo(4800, 0)
    expect(make('extraFar', long)).toBeCloseTo(9000, 0)
    // ~3 km: standard is floored at 400 m; far and extra far have their own floors.
    const short = makeLongTrack(3)
    expect(make('standard', short)).toBeCloseTo(400, 0)
    expect(make('far', short)).toBeCloseTo(1500, 0)
    expect(make('extraFar', short)).toBeCloseTo(3500, 0)
    // ~12 km: standard 960 m.
    const mid = makeLongTrack(12)
    expect(make('standard', mid)).toBeCloseTo(960, 0)
    expect(make('far', mid)).toBeCloseTo(1536, 0)
    expect(make('extraFar', mid)).toBeCloseTo(3500, 0)
  })

  it('never pulls back during the intro, for every preset and route length', () => {
    for (const km of [3, 12, 40]) {
      for (const cameraDistance of ['near', 'standard', 'far', 'extraFar'] as const) {
        const cam = createFlyoverCamera(makeLongTrack(km), {
          durationMs: DURATION_MS,
          aspect: ASPECT,
          cameraDistance 
        })
        expect(cam.panoramaDistanceM).toBeGreaterThanOrEqual((cam.followDistanceM * 1.5) - 1e-6)
        let previous = Infinity
        for (let t = 0; t <= SEGMENTS.introEnd; t += FRAME_MS) {
          const distance = cam.frameAt(t).camera.distanceM
          expect(distance).toBeLessThanOrEqual(previous + 1e-6)
          previous = distance
        }
      }
    }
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

describe('flyover timeline', () => {
  it('keeps the fixed parts when the video is long enough', () => {
    const segments = computeFlyoverSegments(60_000)
    expect(segments.introEnd).toBe(2000)
    expect(segments.outroEnd - segments.travelEnd).toBe(2500)
    expect(segments.flatTransitionEnd - segments.outroEnd).toBe(1500)
    expect(segments.holdEnd - segments.flatTransitionEnd).toBe(3000)
  })

  it('shortens every fixed part proportionally on a short video and keeps each > 0', () => {
    const segments = computeFlyoverSegments(10_000)
    expect(segments.travelEnd - segments.introEnd).toBeCloseTo(6000)
    const parts = [
      segments.introEnd,
      segments.outroEnd - segments.travelEnd,
      segments.flatTransitionEnd - segments.outroEnd,
      segments.holdEnd - segments.flatTransitionEnd,
    ]
    for (const part of parts) {
      expect(part).toBeGreaterThan(0)
    }
    expect(parts[0] / 2000).toBeCloseTo(parts[3] / 3000)
    expect(parts[0]).toBeLessThan(2000)
  })

  it('derives the default length from the distance, clamped to the allowed range', () => {
    // 9 s fixed + km * 1.5 s
    expect(getFlyoverDefaultDurationMs(12)).toBe(27_000)
    expect(getFlyoverDefaultDurationMs(0)).toBe(15_000)
    expect(getFlyoverDefaultDurationMs(1000)).toBe(120_000)
    expect(getFlyoverDefaultDurationMs(Number.NaN)).toBe(15_000)
  })
})

describe('switchback smoothing', () => {
  it('keeps the camera bearing far steadier than the per-point direction', () => {
    const zigzag = createFlyoverCamera(makeZigzagTrack(), {
      durationMs: DURATION_MS,
      aspect: ASPECT 
    })
    const bearings: number[] = []
    for (let t = SEGMENTS.introEnd; t <= SEGMENTS.travelEnd; t += FRAME_MS) {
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
      pitchDeg: 60,
      aimOffsetDeg: 0 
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
      pitchDeg: 45,
      aimOffsetDeg: 0 
    }, 2000)
    expect(pose.lng).toBeLessThan(121)
    expect(pose.lat).toBeCloseTo(24, 6)
  })

  it('looks straight down from above the target at pitch 0', () => {
    const pose = toCameraPose({
      target,
      distanceM: 800,
      bearingDeg: 123,
      pitchDeg: 0,
      aimOffsetDeg: 0 
    }, 2000)
    expect(pose.lng).toBeCloseTo(121, 9)
    expect(pose.lat).toBeCloseTo(24, 9)
    expect(pose.altitudeM).toBeCloseTo(2800, 6)
  })
})

describe('picked follow pitch', () => {
  const track = makeTrack()
  const params = {
    durationMs: DURATION_MS,
    aspect: ASPECT,
  }
  const midTravel = (SEGMENTS.introEnd + SEGMENTS.travelEnd) / 2
  /** High enough to block every tilted sight line: the avoidance always ends at its lower limit. */
  const wall = (lng: number, lat: number) => (Math.abs(lng - 121.02) < 0.5 && lat > 0 ? 1000 + (Math.max(0, Math.sin(lng * 3000)) * 3000) : 0)
  const travelPitches = (followPitchDeg: number | undefined, terrain: ((lng: number, lat: number) => number) | null) => {
    const camera = createFlyoverCamera(track, {
      ...params,
      terrain,
      followPitchDeg,
    })
    const pitches = []
    for (let t = SEGMENTS.introEnd; t < SEGMENTS.travelEnd; t += FRAME_MS) {
      pitches.push(camera.frameAt(t).camera.pitchDeg)
    }
    return pitches
  }

  it.each([['without terrain', null], ['with terrain', wall]])('leaves the camera as before when absent, %s', (_, terrain) => {
    const absent = createFlyoverCamera(track, {
      ...params,
      terrain,
    })
    const explicit = createFlyoverCamera(track, {
      ...params,
      terrain,
      followPitchDeg: FLYOVER_PITCH.follow,
    })
    for (let t = 0; t <= DURATION_MS; t += 500) {
      expect(explicit.frameAt(t)).toEqual(absent.frameAt(t))
    }
  })

  it('travels at 75 degrees and joins the intro and outro to it', () => {
    const camera = createFlyoverCamera(track, {
      ...params,
      followPitchDeg: 75,
    })
    expect(camera.frameAt(0).camera.pitchDeg).toBe(FLYOVER_PITCH.introStart)
    expect(camera.frameAt(SEGMENTS.introEnd).camera.pitchDeg).toBe(75)
    expect(camera.frameAt(midTravel).camera.pitchDeg).toBe(75)
    expect(camera.frameAt(SEGMENTS.travelEnd).camera.pitchDeg).toBeCloseTo(75, 9)
  })

  it('lets terrain avoidance drop from 75 degrees down to the usual limit', () => {
    const pitches = travelPitches(75, wall)
    expect(Math.min(...pitches)).toBeGreaterThanOrEqual(FLYOVER_PITCH_MIN - 1e-9)
    expect(Math.min(...pitches)).toBeLessThan(FLYOVER_PITCH_MIN + 1)
    expect(Math.max(...pitches)).toBeLessThanOrEqual(75 + 1e-9)
  })

  it('never tilts flatter than a picked pitch at the lower limit', () => {
    for (const pitch of travelPitches(FLYOVER_PITCH_MIN, wall)) {
      expect(pitch).toBeCloseTo(FLYOVER_PITCH_MIN, 9)
    }
  })

  it('is ignored by the overhead camera', () => {
    const plain = createFlyoverCamera(track, {
      ...params,
      cameraMode: 'overhead',
    })
    const picked = createFlyoverCamera(track, {
      ...params,
      cameraMode: 'overhead',
      followPitchDeg: 75,
    })
    for (let t = 0; t <= DURATION_MS; t += 500) {
      expect(picked.frameAt(t)).toEqual(plain.frameAt(t))
    }
  })
})
