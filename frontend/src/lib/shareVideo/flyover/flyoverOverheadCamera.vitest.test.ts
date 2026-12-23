import { describe, expect, it } from 'vitest'
import { createFlyoverCamera } from './flyoverCamera'
import { computeFlyoverSegments } from './flyoverTimeline'

const DURATION_MS = 30_000
const SEGMENTS = computeFlyoverSegments(DURATION_MS)
const FRAME_MS = 1000 / 30

/** A winding climb, ~6 km. */
const track = Array.from({ length: 301 }, (_, i) => ({
  lat: 24 + (i * 0.00018),
  lng: 121 + (i * 0.00012) + (Math.sin(i / 20) * 0.0015),
  altitudeM: 1000 + (i * 4),
}))

/** A north-south ridge next to the route, high enough to block tilted sight lines. */
const ridge = (lng: number) => 1500 + (Math.max(0, Math.sin(lng * 2000)) * 900)

const params = {
  durationMs: DURATION_MS,
  aspect: 9 / 16,
}

const angleDiff = (a: number, b: number) => ((((a - b) % 360) + 540) % 360) - 180

describe.each([
  ['without terrain', null],
  ['with terrain', ridge],
])('overhead camera %s', (_, terrain) => {
  const camera = createFlyoverCamera(track, {
    ...params,
    terrain,
    cameraMode: 'overhead',
  })

  it('looks straight down, north up, with the point centered while travelling', () => {
    for (let t = SEGMENTS.introEnd; t < SEGMENTS.travelEnd; t += FRAME_MS) {
      const frame = camera.frameAt(t)
      expect(frame.camera.pitchDeg).toBe(0)
      expect(frame.camera.aimOffsetDeg).toBe(0)
      expect(frame.camera.bearingDeg).toBe(0)
      expect(frame.camera.distanceM).toBe(camera.followDistanceM)
    }
    expect(camera.frameAt((SEGMENTS.introEnd + SEGMENTS.travelEnd) / 2).markerAlpha).toBeCloseTo(1, 9)
  })

  it('never jumps in bearing, pitch or aim between parts', () => {
    let previous = camera.frameAt(0).camera
    for (let t = FRAME_MS; t <= DURATION_MS; t += FRAME_MS) {
      const shot = camera.frameAt(t).camera
      expect(Math.abs(angleDiff(shot.bearingDeg, previous.bearingDeg))).toBeLessThan(3)
      expect(Math.abs(shot.pitchDeg - previous.pitchDeg)).toBeLessThan(3.1)
      expect(Math.abs(shot.aimOffsetDeg - previous.aimOffsetDeg)).toBeLessThan(1)
      previous = shot
    }
  })
})

describe('camera mode default', () => {
  it('is the same as auto', () => {
    const absent = createFlyoverCamera(track, {
      ...params,
      terrain: ridge,
    })
    const auto = createFlyoverCamera(track, {
      ...params,
      terrain: ridge,
      cameraMode: 'auto',
    })
    for (let t = 0; t <= DURATION_MS; t += 500) {
      expect(auto.frameAt(t)).toEqual(absent.frameAt(t))
    }
  })
})
