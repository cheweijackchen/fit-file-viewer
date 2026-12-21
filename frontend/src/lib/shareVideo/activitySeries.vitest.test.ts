import { describe, expect, it } from 'vitest'
import { createActivitySeries, type ActivityTotals, type ActivitySample } from './activitySeries'
import type { TrackTimelinePoint } from '../shareImage/types'

/** 61 points, 10 s and 0.03 km apart (a 3.6 km/h walk) climbing 1 m per point. */
function steadyTimeline(count = 61): TrackTimelinePoint[] {
  return Array.from({ length: count }, (_, i) => ({
    elapsedSec: i * 10,
    distanceKm: i * 0.03,
    heartRate: 100 + i,
    altitudeM: 1000 + i,
  }))
}

const totals: ActivityTotals = {
  distanceKm: 1.8,
  durationSec: 600,
  ascentM: 60,
  maxElevationM: 1060,
}

function allSamples(timeline: TrackTimelinePoint[], t: ActivityTotals): ActivitySample[] {
  const series = createActivitySeries(timeline, t)
  if (!series) {
    throw new Error('no series')
  }
  return Array.from({ length: series.pointCount }, (_, i) => series.sampleAt(i, 0))
}

describe('createActivitySeries', () => {
  it('returns null without points', () => {
    expect(createActivitySeries([], totals)).toBeNull()
  })

  it('starts at zero and ends exactly on the official values', () => {
    const samples = allSamples(steadyTimeline(), totals)
    expect(samples[0]).toMatchObject({
      elapsedSec: 0,
      distanceKm: 0,
      ascentM: 0 
    })
    expect(samples.at(-1)).toMatchObject({
      elapsedSec: 600,
      distanceKm: 1.8,
      maxElevationM: 1060 
    })
    expect(samples.at(-1)?.ascentM).toBeCloseTo(60, 9)
  })

  it('never decreases time, distance, ascent or the highest point', () => {
    const noisy = steadyTimeline().map((p, i) => ({
      ...p,
      distanceKm: i % 7 === 3 ? (p.distanceKm ?? 0) - 0.02 : p.distanceKm,
      elapsedSec: i % 5 === 2 ? (p.elapsedSec ?? 0) - 4 : p.elapsedSec,
      altitudeM: 1000 + ((i * 37) % 11),
    }))
    const samples = allSamples(noisy, {
      ...totals,
      maxElevationM: 1010 
    })
    samples.forEach((sample, i) => {
      if (i === 0) {
        return
      }
      const prev = samples[i - 1]
      expect(sample.elapsedSec).toBeGreaterThanOrEqual(prev.elapsedSec)
      expect(sample.distanceKm).toBeGreaterThanOrEqual(prev.distanceKm)
      expect(sample.ascentM).toBeGreaterThanOrEqual(prev.ascentM)
      expect(sample.maxElevationM as number).toBeGreaterThanOrEqual(prev.maxElevationM as number)
    })
  })

  it('scales time (pauses included) and distance to the official values', () => {
    // a 20 minute pause in the middle, and an odometer reading twice the official distance
    const paused = steadyTimeline().map((p, i) => ({
      ...p,
      elapsedSec: (i * 10) + (i > 30 ? 1200 : 0),
      distanceKm: (p.distanceKm ?? 0) * 2,
    }))
    const samples = allSamples(paused, totals)
    expect(samples.at(-1)?.elapsedSec).toBeCloseTo(600, 9)
    expect(samples.at(-1)?.distanceKm).toBeCloseTo(1.8, 9)
  })

  it('interpolates between points', () => {
    const series = createActivitySeries(steadyTimeline(), totals)
    const a = series?.sampleAt(10, 0)
    const b = series?.sampleAt(11, 0)
    const mid = series?.sampleAt(10, 0.5)
    expect(mid?.distanceKm).toBeCloseTo(((a?.distanceKm ?? 0) + (b?.distanceKm ?? 0)) / 2, 9)
    expect(mid?.elapsedSec).toBeCloseTo(((a?.elapsedSec ?? 0) + (b?.elapsedSec ?? 0)) / 2, 9)
  })

  it('scales the climb to the official ascent, and shows 0 when the official ascent is 0', () => {
    const doubled = allSamples(steadyTimeline(), {
      ...totals,
      ascentM: 120 
    })
    expect(doubled.at(-1)?.ascentM).toBeCloseTo(120, 9)
    expect(doubled[30].ascentM).toBeCloseTo(60, 9)
    const none = allSamples(steadyTimeline(), {
      ...totals,
      ascentM: 0 
    })
    expect(none.every(s => s.ascentM === 0)).toBe(true)
  })

  it('spreads an official climb over the distance when the raw altitude is flat', () => {
    const flat = steadyTimeline().map(p => ({
      ...p,
      altitudeM: 500 
    }))
    const samples = allSamples(flat, totals)
    expect(samples.at(-1)?.ascentM).toBeCloseTo(60, 9)
    expect(samples[30].ascentM).toBeCloseTo(30, 9)
  })

  it('converges the highest point to the official one', () => {
    const samples = allSamples(steadyTimeline(), {
      ...totals,
      maxElevationM: 1100 
    })
    expect(samples[0].maxElevationM).toBe(1000)
    expect(samples.at(-1)?.maxElevationM).toBeCloseTo(1100, 9)
  })

  it('reports a null highest point shown as official when altitude is unknown', () => {
    const noAltitude = steadyTimeline().map(p => ({
      ...p,
      altitudeM: null 
    }))
    expect(allSamples(noAltitude, totals).at(-1)?.maxElevationM).toBe(1060)
    expect(allSamples(noAltitude, {
      ...totals,
      maxElevationM: null 
    })[5].maxElevationM).toBeNull()
  })

  it('computes the instant pace and speed over a distance window', () => {
    const samples = allSamples(steadyTimeline(), totals)
    // 1.8 km / 50 = 0.036 → window is 0.2 km; steady 10 s per 0.03 km = 333.3 s/km, 10.8 km/h
    expect(samples[30].paceSecPerKm).toBeCloseTo(1000 / 3, 6)
    expect(samples[30].speedKmh).toBeCloseTo(10.8, 6)
  })

  it('uses the walked distance while shorter than a window, and nothing at the very start', () => {
    const samples = allSamples(steadyTimeline(), totals)
    expect(samples[0].paceSecPerKm).toBeNull()
    expect(samples[0].speedKmh).toBeNull()
    // 0.03 km walked so far is shorter than the 0.2 km window: that distance is used
    expect(samples[1].paceSecPerKm).toBeCloseTo(1000 / 3, 6)
  })

  it('never yields Infinity or NaN when the activity stands still for a long time', () => {
    const timeline: TrackTimelinePoint[] = Array.from({ length: 40 }, (_, i) => ({
      elapsedSec: i * 30,
      // moves for 10 points, rests for 20 (distance unchanged), moves again
      distanceKm: i < 10 ? i * 0.05 : i < 30 ? 0.45 : 0.45 + ((i - 29) * 0.05),
      heartRate: null,
      altitudeM: 100,
    }))
    const series = createActivitySeries(timeline, {
      distanceKm: 0.95,
      durationSec: 1170,
      ascentM: 0,
      maxElevationM: 100 
    })
    for (let i = 0; i < 40; i++) {
      for (const local of [0, 0.5, 1]) {
        const sample = series?.sampleAt(i, local)
        for (const value of [sample?.paceSecPerKm, sample?.speedKmh]) {
          expect(value === null || (Number.isFinite(value) && (value as number) > 0)).toBe(true)
        }
      }
    }
  })

  it('does not blow up when every record has the same distance and time', () => {
    const timeline = Array.from({ length: 5 }, () => ({
      elapsedSec: 0,
      distanceKm: 0,
      heartRate: null,
      altitudeM: null 
    }))
    const series = createActivitySeries(timeline, totals)
    const sample = series?.sampleAt(2, 0.5)
    expect(sample?.paceSecPerKm === null || Number.isFinite(sample?.paceSecPerKm)).toBe(true)
    expect(Number.isFinite(sample?.distanceKm)).toBe(true)
  })

  it('falls back to a linear ramp without timestamps or distances', () => {
    const bare = Array.from({ length: 11 }, () => ({
      elapsedSec: null,
      distanceKm: null,
      heartRate: null,
      altitudeM: null 
    }))
    const samples = allSamples(bare, totals)
    expect(samples[5]).toMatchObject({
      elapsedSec: 300,
      distanceKm: 0.9 
    })
    expect(samples.at(-1)).toMatchObject({
      elapsedSec: 600,
      distanceKm: 1.8 
    })
  })

  it('uses the per-point heart rate of the nearest point and is null before any reading', () => {
    const series = createActivitySeries(steadyTimeline(), totals)
    expect(series?.sampleAt(20, 0).heartRate).toBe(120)
    expect(series?.sampleAt(20, 0.4).heartRate).toBe(120)
    expect(series?.sampleAt(20, 0.6).heartRate).toBe(121)
    const late = steadyTimeline().map((p, i) => ({
      ...p,
      heartRate: i < 5 ? null : p.heartRate 
    }))
    const lateSeries = createActivitySeries(late, totals)
    expect(lateSeries?.sampleAt(2, 0).heartRate).toBeNull()
    expect(lateSeries?.sampleAt(10, 0).heartRate).toBe(110)
    const none = steadyTimeline().map(p => ({
      ...p,
      heartRate: null 
    }))
    expect(createActivitySeries(none, totals)?.sampleAt(20, 0).heartRate).toBeNull()
  })

  it('drops speeds above 99.9 km/h (GPS jumps) together with the pace', () => {
    const jump = Array.from({ length: 5 }, (_, i) => ({
      elapsedSec: i,
      distanceKm: i * 0.1,
      heartRate: null,
      altitudeM: null 
    }))
    const sample = createActivitySeries(jump, {
      distanceKm: 0.4,
      durationSec: 4,
      ascentM: 0,
      maxElevationM: null 
    })?.sampleAt(3, 0)
    expect(sample?.speedKmh).toBeNull()
    expect(sample?.paceSecPerKm).toBeNull()
  })

  it('clamps out-of-range indices and fractions', () => {
    const series = createActivitySeries(steadyTimeline(), totals)
    expect(series?.sampleAt(-5, -1).distanceKm).toBe(0)
    expect(series?.sampleAt(999, 3).distanceKm).toBeCloseTo(1.8, 9)
    expect(series?.sampleAt(Number.NaN, Number.NaN).distanceKm).toBe(0)
  })

  it('interpolates the current altitude and leaves it undefined without altitude data', () => {
    const series = createActivitySeries(steadyTimeline(), totals)
    expect(series?.sampleAt(0, 0).altitudeM).toBe(1000)
    expect(series?.sampleAt(10, 0.5).altitudeM).toBeCloseTo(1010.5, 9)
    expect(series?.sampleAt(60, 0).altitudeM).toBe(1060)
    const noAltitude = steadyTimeline().map(p => ({
      ...p,
      altitudeM: null 
    }))
    expect(createActivitySeries(noAltitude, totals)?.sampleAt(5, 0.5).altitudeM).toBeUndefined()
  })
})
