import { describe, expect, it } from 'vitest'
import { travelProgress } from './flyoverCamera'
import { createOverlaySampler } from './flyoverOverlayKit'
import { computeFlyoverSegments } from './flyoverTimeline'
import { createTravelPacing, hasTravelTimes } from './travelPacing'
import type { ShareRenderData, TrackTimelinePoint } from '../../shareImage/types'

/** Ten equal steps north with the given clock. */
function makeData(times: (number | null)[]): ShareRenderData {
  const trackPoints = times.map((_, i) => ({
    lat: 24 + (i * 0.001),
    lng: 121 
  }))
  const timeline: TrackTimelinePoint[] = times.map((elapsedSec, i) => ({
    elapsedSec,
    distanceKm: i * 0.111,
    heartRate: null,
    altitudeM: 1000,
  }))
  return {
    stats: {
      distanceKm: (times.length - 1) * 0.111,
      durationSec: 1000,
      ascentM: 0,
      maxElevationM: 1000 
    } as ShareRenderData['stats'],
    trackPoints,
    timeline,
    elevationSamples: [],
  }
}

/** Slow first half, a 500 s stop at the middle point (two records at one place), then a fast second half. */
function makeStopData(): ShareRenderData {
  const data = makeData([0, 80, 160, 240, 320, 400, 900, 940, 980, 1020, 1060, 1100])
  const lats = [0, 1, 2, 3, 4, 5, 5, 6, 7, 8, 9, 10]
  return {
    ...data,
    trackPoints: lats.map(i => ({
      lat: 24 + (i * 0.001),
      lng: 121 
    })),
    timeline: data.timeline!.map((point, i) => ({
      ...point,
      distanceKm: lats[i] * 0.111 
    })),
  }
}

function samples(progressAt: (tau: number) => number): number[] {
  return Array.from({ length: 1001 }, (_, i) => progressAt(i / 1000))
}

function expectMonotone(values: number[]) {
  expect(values[0]).toBe(0)
  expect(values[values.length - 1]).toBe(1)
  values.slice(1).forEach((v, i) => expect(v).toBeGreaterThanOrEqual(values[i]))
}

describe('createTravelPacing', () => {
  it('paces by distance unless asked otherwise', () => {
    const pacing = createTravelPacing(makeStopData())
    expect(pacing.mode).toBe('distance')
    expect(pacing.progressAt(0.3)).toBe(travelProgress(0.3))
    expect(pacing.positionAt(0.3)).toBeNull()
  })

  it('follows the activity clock, standing still during a stop while the clock runs on', () => {
    const data = makeStopData()
    const pacing = createTravelPacing(data, 'time')
    expect(pacing.mode).toBe('time')
    expectMonotone(samples(pacing.progressAt))
    // 400..900 s of 1100 s is the stop, at half the route.
    for (const tau of [0.45, 0.6, 0.75]) {
      expect(pacing.progressAt(tau)).toBeCloseTo(0.5, 6)
      expect(pacing.positionAt(tau)!.index).toBe(5)
    }
    expect(pacing.positionAt(0.75)!.local).toBeGreaterThan(pacing.positionAt(0.45)!.local)

    const sampler = createOverlaySampler(data, 30_000, { travelPacing: 'time' })
    const { introEnd, travelEnd } = computeFlyoverSegments(30_000)
    const at = (tau: number) => introEnd + (tau * (travelEnd - introEnd))
    const early = sampler.sampleAt(sampler.progressAt(at(0.45)), at(0.45))!
    const late = sampler.sampleAt(sampler.progressAt(at(0.75)), at(0.75))!
    expect(late.distanceKm).toBeCloseTo(early.distanceKm)
    // The activity is scaled to 1000 s; 30 % of the video is about 30 % of that.
    expect(late.elapsedSec - early.elapsedSec).toBeGreaterThan(200)
  })

  it('spreads missing times by distance', () => {
    const gaps = makeData([0, null, null, 300, null, 500, null, null, null, null, 900])
    const pacing = createTravelPacing(gaps, 'time')
    expect(pacing.mode).toBe('time')
    expectMonotone(samples(pacing.progressAt))
    // Point 5 (half of the way) was passed at 500 s of 900 s: mid-ramps the travel share equals the time share.
    expect(travelProgress(0.5)).toBeCloseTo(0.5)
    expect(pacing.positionAt(0.5)!.index).toBeLessThan(5)
    expect(pacing.progressAt(0.5)).toBeCloseTo(0.3 + (0.2 * (150 / 200)), 6)
  })

  it('caps the speed of a stretch recorded in no time', () => {
    // The clock stands still over one step (a paused watch carried along).
    const values = samples(createTravelPacing(makeData([0, 100, 200, 300, 300, 400, 500, 600, 700, 800, 900]), 'time').progressAt)
    expectMonotone(values)
    values.slice(1).forEach((v, i) => expect(v - values[i]).toBeLessThan(0.02))
  })

  it.each([
    ['no times at all', makeData([null, null, null])],
    ['a single time', makeData([null, 5, null])],
    ['a clock that never moves', makeData([0, 0, 0])],
    ['no timeline', {
      ...makeData([0, 10, 20]),
      timeline: undefined 
    }],
  ])('falls back to distance with %s', (_, data) => {
    expect(hasTravelTimes(data)).toBe(false)
    const pacing = createTravelPacing(data, 'time')
    expect(pacing.mode).toBe('distance')
    expectMonotone(samples(pacing.progressAt))
  })
})
