import { describe, expect, it } from 'vitest'
import { FLYOVER_DEFAULT_PART_SECONDS, FLYOVER_PART_RANGES, FLYOVER_PITCH } from './constants'
import { createFlyoverCamera, type FlyoverCamera, type FlyoverFrame } from './flyoverCamera'
import { computeFlyoverSegments, getClosingWindow } from './flyoverTimeline'
import { toLocal } from './geo'
import { hudVisibility } from './hudMath'
import type { FlyoverPartId, FlyoverPartSeconds } from '../types'

const PART_IDS: FlyoverPartId[] = ['intro', 'outro', 'flat', 'hold']
/** All 16 on / off combinations. */
const COMBINATIONS: FlyoverPartSeconds[] = Array.from({ length: 16 }, (_, mask) => Object.fromEntries(
  PART_IDS.map((id, bit) => [id, mask & (1 << bit) ? FLYOVER_DEFAULT_PART_SECONDS[id] : 0]),
) as FlyoverPartSeconds)

const track = Array.from({ length: 301 }, (_, i) => ({
  lat: 24 + (i * 0.00018),
  lng: 121 + (i * 0.00012) + (Math.sin(i / 20) * 0.0015),
  altitudeM: 1000 + (i * 4),
}))
const terrain = (lng: number, lat: number) => 1500 + (Math.sin(lng * 900) * 250) + (Math.cos(lat * 700) * 250)

function angleDiff(a: number, b: number): number {
  return ((((a - b) % 360) + 540) % 360) - 180
}

function values({ camera, progress, markerAlpha }: FlyoverFrame): number[] {
  const { target, distanceM, bearingDeg, pitchDeg, aimOffsetDeg } = camera
  return [target.lng, target.lat, target.altM, distanceM, bearingDeg, pitchDeg, aimOffsetDeg, progress, markerAlpha]
}

/** The largest change from `a` to `b`, per quantity. */
function expectClose(a: FlyoverFrame, b: FlyoverFrame) {
  const frame = {
    lat0: a.camera.target.lat,
    lng0: a.camera.target.lng,
    cosLat0: Math.cos(a.camera.target.lat * Math.PI / 180) 
  }
  const moved = toLocal(b.camera.target.lat, b.camera.target.lng, frame)
  expect(Math.hypot(moved.x, moved.y)).toBeLessThan(1)
  expect(Math.abs(b.camera.target.altM - a.camera.target.altM)).toBeLessThan(1)
  expect(Math.abs((b.camera.distanceM / a.camera.distanceM) - 1)).toBeLessThan(0.005)
  expect(Math.abs(b.camera.pitchDeg - a.camera.pitchDeg)).toBeLessThan(0.2)
  expect(Math.abs(angleDiff(b.camera.bearingDeg, a.camera.bearingDeg))).toBeLessThan(0.2)
  expect(Math.abs(b.camera.aimOffsetDeg - a.camera.aimOffsetDeg)).toBeLessThan(0.1)
}

function boundaries(durationMs: number, parts: FlyoverPartSeconds): number[] {
  const s = computeFlyoverSegments(durationMs, parts)
  return [s.introEnd, s.travelEnd, s.outroEnd, s.flatTransitionEnd, durationMs]
}

describe.each([15_000, 30_000])('every on / off combination at %d ms', (durationMs) => {
  describe.each(['auto', 'overhead'] as const)('%s camera', (cameraMode) => {
    it.each(COMBINATIONS)('intro $intro, outro $outro, flat $flat, hold $hold: finite and continuous', (parts) => {
      for (const sampled of [null, terrain]) {
        const camera: FlyoverCamera = createFlyoverCamera(track, {
          durationMs,
          aspect: 9 / 16,
          cameraMode,
          parts,
          terrain: sampled,
        })
        for (let t = 0; t <= durationMs; t += 250) {
          expect(values(camera.frameAt(t)).every(Number.isFinite)).toBe(true)
        }
        for (const edge of boundaries(durationMs, parts)) {
          expect(values(camera.frameAt(edge)).every(Number.isFinite)).toBe(true)
          expectClose(camera.frameAt(edge - 1), camera.frameAt(edge))
          expectClose(camera.frameAt(edge), camera.frameAt(edge + 1))
        }
      }
    })
  })
})

describe('parts left out', () => {
  const make = (parts?: Partial<FlyoverPartSeconds>) => createFlyoverCamera(track, {
    durationMs: 30_000,
    aspect: 9 / 16,
    parts,
  })

  it('changes nothing when every part keeps its default length', () => {
    const before = make()
    const after = make(FLYOVER_DEFAULT_PART_SECONDS)
    for (let t = 0; t <= 30_000; t += 100) {
      expect(after.frameAt(t)).toEqual(before.frameAt(t))
    }
  })

  it('starts on the first pose of the travel without an intro', () => {
    const camera = make({ intro: 0 })
    const first = camera.frameAt(0)
    expect(first.progress).toBe(0)
    expect(first.camera.distanceM).toBeCloseTo(camera.followDistanceM)
    expect(first.camera.pitchDeg).toBe(FLYOVER_PITCH.follow)
  })

  it('tilts straight from the end of the travel to the top view without an outro', () => {
    const camera = make({ outro: 0 })
    const { travelEnd, outroEnd, flatTransitionEnd } = computeFlyoverSegments(30_000, { outro: 0 })
    expect(outroEnd).toBe(travelEnd)
    expect(camera.frameAt(travelEnd).camera.distanceM).toBeCloseTo(camera.followDistanceM)
    const last = camera.frameAt(flatTransitionEnd).camera
    expect(last.pitchDeg).toBe(0)
    expect(last.bearingDeg).toBeCloseTo(0)
    expect(last.distanceM).toBeCloseTo(camera.flatDistanceM)
  })

  it('holds the last view without the flat part', () => {
    const camera = make({ flat: 0 })
    const { outroEnd } = computeFlyoverSegments(30_000, { flat: 0 })
    const held = camera.frameAt(outroEnd)
    expect(held.camera.pitchDeg).toBe(FLYOVER_PITCH.outroEnd)
    expect(camera.frameAt(30_000).camera).toEqual(held.camera)
  })

  it('ends on the end of the route when nothing follows the travel', () => {
    const camera = make({
      outro: 0,
      flat: 0,
      hold: 0 
    })
    expect(computeFlyoverSegments(30_000, {
      outro: 0,
      flat: 0,
      hold: 0 
    }).travelEnd).toBe(30_000)
    const last = camera.frameAt(30_000)
    expect(last.progress).toBe(1)
    expect(last.camera.distanceM).toBeCloseTo(camera.followDistanceM)
  })
})

describe('timeline lengths', () => {
  it('gives the travel everything with all parts off', () => {
    const none = {
      intro: 0,
      outro: 0,
      flat: 0,
      hold: 0 
    }
    expect(computeFlyoverSegments(30_000, none)).toEqual({
      introEnd: 0,
      travelEnd: 30_000,
      outroEnd: 30_000,
      flatTransitionEnd: 30_000,
      holdEnd: 30_000 
    })
    expect(computeFlyoverSegments(3000, none).travelEnd).toBe(3000)
  })

  it('shortens long parts proportionally to keep the minimum travel', () => {
    const longest = Object.fromEntries(PART_IDS.map(id => [id, FLYOVER_PART_RANGES[id].max])) as FlyoverPartSeconds
    const s = computeFlyoverSegments(15_000, longest)
    expect(s.travelEnd - s.introEnd).toBeCloseTo(6000)
    expect(s.introEnd).toBeCloseTo(6000 * (9 / 24))
  })
})

describe.each(COMBINATIONS)('overlay closing: intro $intro, outro $outro, flat $flat, hold $hold', (parts) => {
  it('is over before the video ends, and the HUD readouts are still shown', () => {
    const segments = computeFlyoverSegments(30_000, parts)
    const closing = getClosingWindow(segments)
    expect(closing.startMs).toBeLessThan(closing.endMs)
    expect(closing.endMs).toBeLessThanOrEqual(closing.settledMs)
    expect(closing.settledMs).toBeLessThanOrEqual(30_000)
    // With something after the travel the swap waits for the point to arrive.
    expect(closing.startMs).toBe(segments.travelEnd < 30_000 ? segments.travelEnd : 28_000)
    expect(hudVisibility(0, segments).base).toBe(parts.intro ? 0 : 1)
    expect(hudVisibility(30_000, segments).base).toBe(1)
    expect(hudVisibility(30_000, segments).follow).toBe(parts.flat ? 0 : 1)
  })
})
