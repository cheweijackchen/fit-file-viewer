import { describe, expect, it } from 'vitest'
import { computeFlyoverSegments } from './flyoverTimeline'
import { altitudeTicks, compassName, compassTicks, cumulativeAscent, formatBearing, hudVisibility, interpolateElevation, normalizeDegrees } from './hudMath'

describe('compass text', () => {
  it('wraps any heading into [0, 360)', () => {
    expect(normalizeDegrees(-10)).toBe(350)
    expect(normalizeDegrees(370)).toBe(10)
    expect(normalizeDegrees(360)).toBe(0)
  })

  it('names the eight sectors', () => {
    expect([0, 45, 90, 135, 180, 225, 270, 315].map(compassName)).toEqual(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'])
    expect(compassName(22)).toBe('N')
    expect(compassName(23)).toBe('NE')
    expect(compassName(359)).toBe('N')
  })

  it('formats the heading with three digits', () => {
    expect(formatBearing(48)).toBe('048° NE')
    expect(formatBearing(0)).toBe('000° N')
    expect(formatBearing(359.6)).toBe('000° N')
    expect(formatBearing(-90)).toBe('270° W')
  })
})

describe('compassTicks', () => {
  it('lists a tick every 15 degrees across the span, left to right', () => {
    const ticks = compassTicks(48, 60, 15)
    expect(ticks.map(t => t.deg)).toEqual([0, 15, 30, 45, 60, 75, 90, 105])
    expect(ticks[0].offsetDeg).toBe(-48)
    expect(ticks[3].offsetDeg).toBe(-3)
  })

  it('labels only the 45 degree ticks', () => {
    const ticks = compassTicks(48, 60, 15)
    expect(ticks.filter(t => t.label).map(t => t.label)).toEqual(['N', 'NE', 'E'])
    expect(ticks.filter(t => t.major).map(t => t.deg)).toEqual([0, 45, 90])
  })

  it('wraps through north', () => {
    const ticks = compassTicks(350, 30, 15)
    expect(ticks.map(t => t.deg)).toEqual([330, 345, 0, 15])
    expect(ticks.find(t => t.deg === 0)?.offsetDeg).toBe(10)
    expect(ticks.find(t => t.deg === 0)?.label).toBe('N')
  })
})

describe('altitudeTicks', () => {
  it('centres the ticks on the altitude and labels every other one', () => {
    const ticks = altitudeTicks(3184, 30, 10, 2)
    expect(ticks.map(t => t.valueM)).toEqual([3160, 3170, 3180, 3190, 3200, 3210])
    expect(ticks.filter(t => t.labeled).map(t => t.valueM)).toEqual([3160, 3180, 3200])
    expect(ticks[2].offsetM).toBe(-4)
  })

  it('labels correctly for negative altitudes', () => {
    const ticks = altitudeTicks(-15, 20, 10, 2)
    expect(ticks.filter(t => t.labeled).map(t => t.valueM)).toEqual([-20, 0])
  })
})

const PROFILE = [
  {
    distanceKm: 0,
    elevationM: 1000 
  },
  {
    distanceKm: 1,
    elevationM: 1100 
  },
  {
    distanceKm: 2,
    elevationM: 1050 
  },
  {
    distanceKm: 4,
    elevationM: 1250 
  },
]

describe('interpolateElevation', () => {
  it('interpolates linearly and clamps at the ends', () => {
    expect(interpolateElevation(PROFILE, 0.5)).toBe(1050)
    expect(interpolateElevation(PROFILE, 3)).toBe(1150)
    expect(interpolateElevation(PROFILE, -1)).toBe(1000)
    expect(interpolateElevation(PROFILE, 9)).toBe(1250)
  })

  it('has no value for an empty profile', () => {
    expect(interpolateElevation([], 1)).toBeNull()
  })
})

describe('cumulativeAscent', () => {
  it('counts only the rises', () => {
    expect(cumulativeAscent(PROFILE, 4)).toBe(300)
    expect(cumulativeAscent(PROFILE, 2)).toBe(100)
  })

  it('cuts the last step at the distance', () => {
    expect(cumulativeAscent(PROFILE, 0.5)).toBe(50)
    expect(cumulativeAscent(PROFILE, 3)).toBe(200)
  })

  it('is zero at the start and for an empty profile', () => {
    expect(cumulativeAscent(PROFILE, 0)).toBe(0)
    expect(cumulativeAscent([], 5)).toBe(0)
  })
})

describe('hudVisibility', () => {
  const segments = computeFlyoverSegments(30000)

  it('fades in through the intro', () => {
    expect(hudVisibility(0, segments).base).toBe(0)
    expect(hudVisibility(segments.introEnd / 2, segments).base).toBeGreaterThan(0)
    expect(hudVisibility(segments.introEnd / 2, segments).base).toBeLessThan(1)
    expect(hudVisibility(segments.introEnd, segments)).toMatchObject({
      base: 1,
      follow: 1 
    })
  })

  it('keeps the readouts and the compass while flying and in the outro', () => {
    expect(hudVisibility(segments.travelEnd, segments)).toMatchObject({
      base: 1,
      follow: 1 
    })
    expect(hudVisibility(segments.outroEnd, segments).follow).toBe(1)
  })

  it('shows the marker frame only while the marker sits at its fixed screen spot (the travel)', () => {
    expect(hudVisibility(0, segments).frame).toBe(0)
    expect(hudVisibility(segments.introEnd, segments).frame).toBe(0)
    expect(hudVisibility(segments.introEnd + 100, segments).frame).toBeGreaterThan(0)
    expect(hudVisibility(segments.introEnd + 100, segments).frame).toBeLessThan(1)
    expect(hudVisibility((segments.introEnd + segments.travelEnd) / 2, segments).frame).toBe(1)
    expect(hudVisibility(segments.travelEnd, segments).frame).toBe(0)
    expect(hudVisibility(segments.outroEnd, segments).frame).toBe(0)
    expect(hudVisibility(segments.holdEnd, segments).frame).toBe(0)
  })

  it('drops the follow group in the flat transition but keeps the readouts, also for the thumbnail', () => {
    const mid = (segments.outroEnd + segments.flatTransitionEnd) / 2
    expect(hudVisibility(mid, segments).follow).toBeCloseTo(0.5)
    expect(hudVisibility(mid, segments).base).toBe(1)
    expect(hudVisibility(segments.holdEnd, segments)).toMatchObject({
      base: 1,
      follow: 0 
    })
  })
})
