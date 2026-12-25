import { describe, expect, it } from 'vitest'
import {
  cameraViewRamps,
  cameraViewRegion,
  type FlyoverCameraView,
  placeCameraViews,
  sampleCameraViews,
  wrapTurnDeg,
} from './cameraViews'
import type { ElevationSampler } from './demSampler'
import { createFlyoverCamera, type FlyoverCamera, type FlyoverCameraParams } from './flyoverCamera'
import { computeFlyoverSegments } from './flyoverTimeline'
import { toCameraPose } from './mapCamera'
import type { FlyoverTrackPoint } from './route'
import { createTravelPacing } from './travelPacing'
import type { ShareRenderData } from '../../shareImage/types'

const FRAME_MS = 1000 / 30
const M_PER_DEG = 111_195
const LAT0 = 24
const LNG0 = 121
const DURATION_MS = 60_000
const { introEnd: INTRO_END, travelEnd: TRAVEL_END } = computeFlyoverSegments(DURATION_MS)
const TRAVEL = {
  startMs: INTRO_END,
  endMs: TRAVEL_END,
}

/** Straight north, 6 km. */
const STRAIGHT: FlyoverTrackPoint[] = Array.from({ length: 301 }, (_, i) => ({
  lat: LAT0 + ((i * 20) / M_PER_DEG),
  lng: LNG0,
  altitudeM: 0,
}))

/** Winds left and right, so that the route heading keeps changing and swings across north. */
const WINDING: FlyoverTrackPoint[] = Array.from({ length: 301 }, (_, i) => ({
  lat: LAT0 + ((i * 20) / M_PER_DEG),
  lng: LNG0 + ((Math.sin(i / 30) * 400) / (M_PER_DEG * Math.cos(LAT0 * (Math.PI / 180)))),
  altitudeM: 0,
}))

/** A wall along the route, 200 to 240 m west of it: between the moving point and a camera looking east. */
const WEST_WALL: ElevationSampler = (lng) => {
  const east = (lng - LNG0) * M_PER_DEG * Math.cos(LAT0 * (Math.PI / 180))
  return east <= -200 && east >= -240 ? 300 : 0
}

const atSeconds = (seconds: number) => ((seconds * 1000) - INTRO_END) / (TRAVEL_END - INTRO_END)

function view(id: string, seconds: number, extra: Partial<FlyoverCameraView> = {}): FlyoverCameraView {
  return {
    id,
    arrivalShare: atSeconds(seconds),
    holdMs: 2000,
    bearingOffsetDeg: 90,
    pitchDeg: 30,
    distanceRatio: 1.5,
    ...extra,
  }
}

function build(views?: FlyoverCameraView[], params: Partial<FlyoverCameraParams> = {}, points = STRAIGHT): FlyoverCamera {
  return createFlyoverCamera(points, {
    durationMs: DURATION_MS,
    aspect: 9 / 16,
    views,
    ...params,
  })
}

function times(durationMs = DURATION_MS): number[] {
  return Array.from({ length: Math.floor(durationMs / FRAME_MS) + 1 }, (_, i) => i * FRAME_MS)
}

/** How far the camera's heading is from the automatic one, -180 to 180. */
function turnAt(camera: FlyoverCamera, plain: FlyoverCamera, tMs: number): number {
  return wrapTurnDeg(camera.frameAt(tMs).camera.bearingDeg - plain.frameAt(tMs).camera.bearingDeg)
}

/** Largest change of the orbit between two consecutive frames of the travel. */
function largestSteps(camera: FlyoverCamera) {
  const largest = {
    bearingDeg: 0,
    pitchDeg: 0,
    distanceShare: 0,
  }
  for (let t = INTRO_END; t + FRAME_MS <= TRAVEL_END; t += FRAME_MS) {
    const a = camera.frameAt(t).camera
    const b = camera.frameAt(t + FRAME_MS).camera
    largest.bearingDeg = Math.max(largest.bearingDeg, Math.abs(wrapTurnDeg(b.bearingDeg - a.bearingDeg)))
    largest.pitchDeg = Math.max(largest.pitchDeg, Math.abs(b.pitchDeg - a.pitchDeg))
    largest.distanceShare = Math.max(largest.distanceShare, Math.abs((b.distanceM / a.distanceM) - 1))
  }
  return largest
}

describe('camera views: placing', () => {
  it('leaves a second at both ends of the travel, a quarter each when the travel is very short', () => {
    expect(cameraViewRegion({
      startMs: 2000,
      endMs: 20_000,
    })).toEqual({
      startMs: 3000,
      endMs: 19_000,
    })
    expect(cameraViewRegion({
      startMs: 0,
      endMs: 2000,
    })).toEqual({
      startMs: 500,
      endMs: 1500,
    })
  })

  it('keeps views a second apart, in time order, with the hold inside its limits', () => {
    const { placed } = placeCameraViews([view('b', 20, { holdMs: 90_000 }), view('a', 20, { holdMs: 1 })], TRAVEL)
    expect(placed.map(v => v.id)).toEqual(['b', 'a'])
    expect(placed[0].endMs - placed[0].startMs).toBe(20_000)
    expect(placed[1].startMs).toBeCloseTo(placed[0].endMs + 1000)
    expect(placed[1].endMs - placed[1].startMs).toBeCloseTo(500)
  })

  it('reports the views a shorter video has no room for, and shows them again when it is longer', () => {
    const views = [view('a', 8, { holdMs: 4000 }), view('b', 30), view('c', 45)]
    expect(build(views).views.unplaced).toEqual([])
    const short = build(views, { durationMs: 15_000 })
    expect(short.views.placed.map(v => v.id)).toEqual(['a'])
    expect(short.views.unplaced).toEqual([views[1], views[2]])
    expect(views[0].holdMs).toBe(4000)
    expect(build(views).views.placed.map(v => v.id)).toEqual(['a', 'b', 'c'])
  })

  it('fits a view into the 6 s travel of a 15 s video, turning within the travel', () => {
    const { introEnd, travelEnd } = computeFlyoverSegments(15_000)
    const plain = build(undefined, { durationMs: 15_000 })
    const camera = build([view('a', 0, {
      arrivalShare: 0.5,
      holdMs: 20_000,
    })], { durationMs: 15_000 })
    const [placed] = camera.views.placed
    expect(placed.startMs).toBeCloseTo(introEnd + 3000)
    expect(placed.endMs).toBeCloseTo(travelEnd - 1000)
    expect(cameraViewRamps(camera.views.placed, {
      startMs: introEnd,
      endMs: travelEnd,
    })[0]).toMatchObject({
      inStartMs: introEnd,
      outEndMs: travelEnd,
    })
    for (const t of times(15_000).filter(ms => ms <= introEnd || ms >= travelEnd)) {
      expect(camera.frameAt(t)).toEqual(plain.frameAt(t))
    }
  })
})

describe('camera views: timing and mixing', () => {
  const plain = build()

  it('gives the very same frames without views', () => {
    const empty = build([])
    for (const t of times()) {
      expect(empty.frameAt(t)).toEqual(plain.frameAt(t))
    }
  })

  it('ignores the views when overhead', () => {
    const params = {
      cameraMode: 'overhead',
      terrain: WEST_WALL,
    } as const
    const overhead = build(undefined, params)
    const withViews = build([view('a', 20), view('b', 30)], params)
    for (const t of times()) {
      expect(withViews.frameAt(t)).toEqual(overhead.frameAt(t))
    }
    expect(withViews.views).toEqual({
      placed: [],
      unplaced: [],
    })
    expect(withViews.viewValuesAt(20_000, overhead.frameAt(20_000).camera)).toBeNull()
    expect(withViews.viewCameraAt(20_000, [view('a', 20)])).toBeNull()
  })

  it('turns in from 3 s before the arrival, holds, and is back 3 s after the hold', () => {
    const camera = build([view('a', 30)])
    for (const t of times().filter(ms => ms <= 27_000 || ms >= 35_000)) {
      expect(camera.frameAt(t)).toEqual(plain.frameAt(t))
    }
    for (const t of [30_000, 31_000, 32_000]) {
      const frame = camera.frameAt(t)
      expect(turnAt(camera, plain, t)).toBeCloseTo(90)
      expect(frame.camera.pitchDeg).toBe(30)
      expect(frame.camera.distanceM).toBeCloseTo(camera.followDistanceM * 1.5)
      // The look-at point, the aim and the moving point stay the automatic camera's.
      expect(frame.camera.target).toEqual(plain.frameAt(t).camera.target)
      expect(frame.camera.aimOffsetDeg).toBe(plain.frameAt(t).camera.aimOffsetDeg)
      expect(frame.progress).toBe(plain.frameAt(t).progress)
    }
    // Half way through the turn: linear in pitch and in the logarithm of the distance.
    const half = camera.frameAt(28_500).camera
    expect(turnAt(camera, plain, 28_500)).toBeCloseTo(45)
    expect(half.pitchDeg).toBeCloseTo((65 + 30) / 2)
    expect(half.distanceM).toBeCloseTo(camera.followDistanceM * Math.sqrt(1.5))
    // Slow at both ends.
    expect(turnAt(camera, plain, 27_100)).toBeLessThan(1)
  })

  it('turns straight to a view less than 6 s later, and goes back in between otherwise', () => {
    const close = [view('a', 20), view('b', 27.9, { bearingOffsetDeg: 30 })]
    const direct = build(close)
    expect(cameraViewRamps(direct.views.placed, TRAVEL)[1].direct).toBe(true)
    const between = turnAt(direct, plain, (22_000 + 27_900) / 2)
    expect(between).toBeCloseTo(60)

    const far = build([view('a', 20), view('b', 28)])
    expect(cameraViewRamps(far.views.placed, TRAVEL)[1].direct).toBe(false)
    expect(turnAt(far, plain, 25_000)).toBeCloseTo(0)
  })

  it('does not jump where the windows meet', () => {
    const views = [view('a', 10), view('b', 14, { pitchDeg: 70 }), view('c', 30, { distanceRatio: 0.6 })]
    const camera = build(views)
    const ramps = cameraViewRamps(camera.views.placed, TRAVEL)
    const edges = camera.views.placed.flatMap((v, i) => [ramps[i].inStartMs, v.startMs, v.endMs, ramps[i].outEndMs])
    for (const edge of edges) {
      const before = camera.frameAt(edge - 0.01).camera
      const after = camera.frameAt(edge + 0.01).camera
      expect(Math.abs(wrapTurnDeg(after.bearingDeg - before.bearingDeg))).toBeLessThan(0.01)
      expect(after.pitchDeg).toBeCloseTo(before.pitchDeg, 2)
      expect(after.distanceM).toBeCloseTo(before.distanceM, 0)
    }
    expect(sampleCameraViews(camera.views.placed, ramps, INTRO_END)).toBeNull()
  })

  it.each([180, -180])('keeps turning the same way for %i degrees while the route bends', (offset) => {
    const automatic = build(undefined, {}, WINDING)
    const camera = build([view('a', 20, { bearingOffsetDeg: offset })], {}, WINDING)
    const side = Math.sign(offset)
    const turns = (from: number, to: number) => times()
      .filter(t => t > from && t < to)
      .map(t => turnAt(camera, automatic, t) * side)
    // Signed the picked way all along: growing on the way in, shrinking on the way back.
    const into = turns(17_000, 20_000 - FRAME_MS)
    const back = turns(22_000 + FRAME_MS, 25_000)
    into.slice(1).forEach((turn, i) => expect(turn).toBeGreaterThanOrEqual(into[i] - 1e-6))
    back.slice(1).forEach((turn, i) => expect(turn).toBeLessThanOrEqual(back[i] + 1e-6))
    expect(Math.min(...into, ...back)).toBeGreaterThanOrEqual(-1e-6)
  })

  it('turns the shortest way between two views, across the back of the route', () => {
    const camera = build([view('a', 20, { bearingOffsetDeg: 170 }), view('b', 27, { bearingOffsetDeg: -170 })])
    expect(Math.abs(turnAt(camera, plain, (22_000 + 27_000) / 2))).toBeCloseTo(180)
    expect(wrapTurnDeg(540)).toBe(180)
    expect(wrapTurnDeg(-540)).toBe(-180)
    expect(wrapTurnDeg(350)).toBe(-10)
  })

  it('turns across north without swinging round', () => {
    // The straight route heads north: -20 and 20 degrees are 340 and 20 on the compass.
    const camera = build([view('a', 20, { bearingOffsetDeg: -20 }), view('b', 27, { bearingOffsetDeg: 20 })])
    expect(camera.frameAt(21_000).camera.bearingDeg).toBeCloseTo(340)
    expect(camera.frameAt(27_500).camera.bearingDeg).toBeCloseTo(20)
    for (const t of times().filter(ms => ms > 17_000 && ms < 32_000)) {
      expect(Math.abs(turnAt(camera, plain, t))).toBeLessThanOrEqual(20 + 1e-6)
    }
  })

  it('moves smoothly frame by frame', () => {
    const steps = largestSteps(build([view('a', 10), view('b', 16, { bearingOffsetDeg: -90 })], {}, WINDING))
    expect(steps.bearingDeg).toBeLessThan(4)
    expect(steps.pitchDeg).toBeLessThan(2)
    expect(steps.distanceShare).toBeLessThan(0.03)
  })
})

describe('camera views: stored values', () => {
  const camera = build([], {}, WINDING)

  it('reads an orbit back as it was stored', () => {
    const values = {
      bearingOffsetDeg: -135,
      pitchDeg: 50,
      distanceRatio: 2,
    }
    const orbit = camera.viewCameraAt(20_000, [view('a', 20, values)])
    expect(orbit).toMatchObject({ raised: false })
    const stored = orbit && camera.viewValuesAt(20_000, orbit)
    expect(stored?.bearingOffsetDeg).toBeCloseTo(values.bearingOffsetDeg)
    expect(stored?.pitchDeg).toBeCloseTo(values.pitchDeg)
    expect(stored?.distanceRatio).toBeCloseTo(values.distanceRatio)
  })

  it.each([180, -180])('keeps the sign of a half turn of %i degrees through a change of pitch', (offset) => {
    for (const tMs of times().filter((t, i) => t >= INTRO_END + 1000 && t <= TRAVEL_END - 1500 && i % 30 === 0)) {
      const edited = view('a', tMs / 1000, { bearingOffsetDeg: offset })
      const orbit = camera.viewCameraAt(tMs, [edited])
      const stored = orbit && camera.viewValuesAt(tMs, {
        ...orbit,
        pitchDeg: 50,
      }, edited)
      expect(stored?.bearingOffsetDeg).toBe(offset)
    }
  })

  it('keeps pitch and distance in range', () => {
    expect(camera.viewValuesAt(20_000, {
      bearingDeg: 0,
      pitchDeg: 89,
      distanceM: 1,
    })).toMatchObject({
      pitchDeg: 75,
      distanceRatio: 0.6,
    })
    expect(camera.viewCameraAt(20_000, [view('a', 20, { distanceRatio: 0.1 })])?.distanceM).toBeCloseTo(camera.followDistanceM * 0.6)
    // Never closer than 150 m, even for a short follow distance.
    const flat = build([view('a', 20, { distanceRatio: 0.6 })], { cameraDistance: 'near' })
    expect(flat.frameAt(20_000).camera.distanceM).toBeGreaterThanOrEqual(150)
  })
})

describe('camera views: terrain', () => {
  const params = { terrain: WEST_WALL }
  const low = view('a', 30, {
    pitchDeg: 70,
    holdMs: 4000,
  })
  const camera = build([low], params)
  const plain = build(undefined, params)

  it('raises the camera where the moving point would be hidden, early and smoothly, without storing it', () => {
    const frame = camera.frameAt(31_000)
    expect(frame.camera.pitchDeg).toBeLessThan(low.pitchDeg)
    const pose = toCameraPose(frame.camera, frame.camera.target.altM)
    const marker = camera.route.pointAt(frame.progress * camera.totalM)
    expect(camera.isClear(pose, {
      ...marker,
      altM: 0,
    }, 4)).toBe(true)
    expect(frame.markerAlpha).toBeCloseTo(1)
    expect(largestSteps(camera).pitchDeg).toBeLessThan(2)
    for (const t of times().filter(ms => ms <= 27_000 || ms >= 37_000)) {
      expect(camera.frameAt(t)).toEqual(plain.frameAt(t))
    }
    expect(camera.views.placed[0].pitchDeg).toBe(70)
    expect(camera.viewCameraAt(31_000, [low])).toMatchObject({
      raised: true,
      pitchDeg: frame.camera.pitchDeg,
    })
  })

  it('keeps the picked pitch when nothing is in the way', () => {
    const clear = view('a', 30, {
      bearingOffsetDeg: -90,
      pitchDeg: 70,
    })
    expect(build([clear], params).frameAt(31_000).camera.pitchDeg).toBeCloseTo(70)
    expect(camera.viewCameraAt(30_000, [clear])).toMatchObject({
      pitchDeg: 70,
      raised: false,
    })
  })

  it('does not ask for the route around the moving point to be visible', () => {
    // A wall across the route 300 m ahead of the moving point hides the route behind it, not the point. The long video
    // keeps the point from reaching it while the view is up.
    const durationMs = 120_000
    const at = build(undefined, { durationMs }).frameAt(60_000).progress * 6000
    const across: ElevationSampler = (_lng, lat) => {
      const north = (lat - LAT0) * M_PER_DEG
      return north >= at + 300 && north <= at + 340 ? 100 : 0
    }
    const travel = computeFlyoverSegments(durationMs)
    const ahead = build([view('a', 0, {
      arrivalShare: (60_000 - travel.introEnd) / (travel.travelEnd - travel.introEnd),
      bearingOffsetDeg: 0,
      pitchDeg: 70,
      holdMs: 500,
    })], {
      durationMs,
      terrain: across,
    })
    expect(build(undefined, {
      durationMs,
      terrain: across,
    }).frameAt(60_000).camera.pitchDeg).toBeLessThan(65)
    expect(ahead.frameAt(60_000).camera.pitchDeg).toBeCloseTo(70)
  })

  it('keeps the camera out of the ground', () => {
    // High ground everywhere west of the route, where the camera would sit.
    const plateau: ElevationSampler = lng => (lng < LNG0 - 0.003 ? 400 : 0)
    const frame = build([low], { terrain: plateau }).frameAt(31_000)
    const pose = toCameraPose(frame.camera, frame.camera.target.altM)
    expect(pose.altitudeM).toBeGreaterThan(plateau(pose.lng, pose.lat) ?? 0)
  })
})

describe('camera views: level ground', () => {
  const level: ElevationSampler = () => 500

  it.each(['near', 'standard', 'extraFar'] as const)('never raises any pitch or distance (%s follow distance)', (cameraDistance) => {
    const params = {
      terrain: level,
      cameraDistance,
    }
    const camera = build(undefined, params)
    for (const pitchDeg of [0, 30, 65, 70, 72.5, 75]) {
      for (const distanceRatio of [0.6, 1, 3]) {
        const picked = view('a', 30, {
          pitchDeg,
          distanceRatio,
        })
        expect(camera.viewCameraAt(31_000, [picked])).toMatchObject({
          pitchDeg,
          raised: false,
        })
      }
    }
    const built = build([view('a', 30, {
      pitchDeg: 75,
      distanceRatio: 0.6,
    })], params)
    for (const t of times()) {
      expect(built.frameAt(t).markerAlpha).toBe(1)
    }
    expect(built.frameAt(31_000).camera.pitchDeg).toBe(75)
  })
})

describe('camera views: the preview of an edit', () => {
  /** Repeatable random numbers. */
  function randomOf(seed: number): () => number {
    let state = seed
    return () => {
      state = (state * 48_271) % 2_147_483_647
      return state / 2_147_483_647
    }
  }

  /** Rolling hills with ridges, from a few hundred meters to a few meters high. */
  function hills(random: () => number): ElevationSampler {
    const waves = Array.from({ length: 5 }, () => ({
      height: 20 + (random() * 220),
      east: (random() - 0.5) * 0.03,
      north: (random() - 0.5) * 0.03,
      phase: random() * 7,
    }))
    return (lng, lat) => waves.reduce((sum, wave) => {
      const x = (lng - LNG0) * M_PER_DEG
      const y = (lat - LAT0) * M_PER_DEG
      return sum + (wave.height * Math.sin((x * wave.east) + (y * wave.north) + wave.phase))
    }, 0)
  }

  it('shows the pitch the rebuilt camera has, and says truly whether it is raised', () => {
    let compared = 0
    let raised = 0
    for (let seed = 1; seed <= 24; seed++) {
      const random = randomOf(seed * 7919)
      const params = { terrain: hills(random) }
      const pick = (id: string, seconds: number, holdMs: number) => view(id, seconds, {
        holdMs,
        bearingOffsetDeg: (random() * 360) - 180,
        pitchDeg: 40 + (random() * 35),
        distanceRatio: 0.6 + (random() * 2.4),
      })
      const first = 4 + (random() * 6)
      const hold = 0.5 + (random() * 19.5)
      // One at the head of the travel, a close neighbor (a direct turn), one further on and one at the very end.
      const views = [
        pick('a', first, hold * 1000),
        pick('b', first + hold + 1 + (random() * 4), 500 + (random() * 3000)),
        pick('c', 38 + (random() * 5), 500 + (random() * 4000)),
        pick('d', 60, 2000),
      ]
      const rebuilt = build(views, params)
      // The camera being edited still has other views.
      const before = build([pick('z', 20, 2000)], params)
      for (const placed of rebuilt.views.placed) {
        for (const tMs of [placed.startMs, (placed.startMs + placed.endMs) / 2, placed.endMs]) {
          const shown = rebuilt.frameAt(tMs).camera
          const preview = before.viewCameraAt(tMs, views)
          expect(Math.abs((preview?.pitchDeg ?? NaN) - shown.pitchDeg)).toBeLessThanOrEqual(0.5)
          expect(preview?.raised).toBe(placed.pitchDeg - shown.pitchDeg > 1)
          compared++
          raised += preview?.raised ? 1 : 0
        }
      }
    }
    expect(compared).toBeGreaterThan(200)
    // The terrains do get in the way, or this would compare nothing but untouched pitches.
    expect(raised).toBeGreaterThan(compared / 10)
  })
})

describe('camera views: pacing by activity time', () => {
  // Walks 3 km, rests for as long as the walk took, then walks the other 3 km.
  const data = {
    // The middle point twice, 3000 s apart: a stop.
    trackPoints: [...STRAIGHT.slice(0, 151), ...STRAIGHT.slice(150)],
    timeline: [...STRAIGHT.slice(0, 151), ...STRAIGHT.slice(150)].map((_, i) => ({ elapsedSec: i <= 150 ? i * 10 : (i * 10) + 2990 })),
  } as unknown as ShareRenderData
  const pacing = createTravelPacing(data, 'time')

  it('finds the first time a place is reached, also at a stop', () => {
    const stopped = pacing.progressAt(0.5)
    const arrival = pacing.tauAt(stopped)
    expect(pacing.progressAt(arrival)).toBeCloseTo(stopped, 6)
    expect(pacing.progressAt(arrival - 0.01)).toBeLessThan(stopped)
    expect(arrival).toBeLessThan(0.3)
    for (const tau of [0, 0.1, 0.9, 1]) {
      expect(pacing.tauAt(pacing.progressAt(tau))).toBeCloseTo(tau, 4)
    }
    const even = createTravelPacing(data)
    expect(even.tauAt(0.5)).toBeCloseTo(0.5)
  })

  it('holds a view while the moving point stands still', () => {
    const middle = INTRO_END + ((TRAVEL_END - INTRO_END) / 2)
    const camera = build([view('a', middle / 1000)], { travelProgressAt: pacing.progressAt })
    const automatic = build(undefined, { travelProgressAt: pacing.progressAt })
    expect(camera.frameAt(middle + 2000).progress).toBe(camera.frameAt(middle).progress)
    expect(turnAt(camera, automatic, middle + 1000)).toBeCloseTo(90)
  })
})
