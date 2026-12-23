import { describe, expect, it } from 'vitest'
import { travelProgress } from '@/lib/shareVideo/flyover/flyoverCamera'
import { createDemoTrailRoute } from './demoRoute'
import { computeElevationProfile, computePlaybarSections } from './playbar'

const { data } = createDemoTrailRoute('Demo')

describe('computePlaybarSections', () => {
  it('lays out five contiguous parts that fill the bar', () => {
    const sections = computePlaybarSections(30_000)
    expect(sections.map(s => s.id)).toEqual(['intro', 'travel', 'outro', 'flat', 'hold'])
    expect(sections.map(s => s.endMs)).toEqual([2000, 23_000, 25_500, 27_000, 30_000])
    expect(sections.reduce((sum, s) => sum + s.ratio, 0)).toBeCloseTo(1)
  })

  it('merges the last three parts on narrow screens', () => {
    const sections = computePlaybarSections(30_000, { compact: true })
    expect(sections.map(s => s.id)).toEqual(['intro', 'travel', 'ending'])
    expect(sections[2]).toMatchObject({
      startMs: 23_000,
      endMs: 30_000,
    })
  })
})

describe('computeElevationProfile', () => {
  it('spans the travel part and follows the speed ramps', () => {
    const profile = computeElevationProfile(data, 30_000, 101)!
    expect(profile.points[0]).toMatchObject({
      timeMs: 2000,
      level: 0,
    })
    expect(profile.points[100].timeMs).toBe(23_000)
    expect(profile.points[100].elevationM).toBeCloseTo(3422)

    // A route climbing at a constant rate shows the ramp directly.
    const straight = {
      ...data,
      trackPoints: [{
        lat: 24,
        lng: 121,
      }, {
        lat: 24.01,
        lng: 121,
      }],
      timeline: data.timeline!.slice(0, 2).map((p, i) => ({
        ...p,
        altitudeM: i * 1000,
      })),
    }
    const ramped = computeElevationProfile(straight, 30_000, 101)!
    expect(ramped.points[2].elevationM).toBeCloseTo(travelProgress(0.02) * 1000)
    expect(ramped.points[2].elevationM).toBeLessThan(20)
  })

  it('is null without altitude data', () => {
    const flat = {
      ...data,
      timeline: data.timeline!.map(p => ({
        ...p,
        altitudeM: null,
      })),
    }
    expect(computeElevationProfile(flat, 30_000)).toBeNull()
    expect(computeElevationProfile({
      ...data,
      timeline: undefined,
    }, 30_000)).toBeNull()
  })
})
