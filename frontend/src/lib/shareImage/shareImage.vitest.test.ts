import { describe, expect, it } from 'vitest'
import type { ParsedFit } from '@/model/fitParser'
import {
  downsampleKeepingPeak,
  extractElevationSamples,
  extractShareStats,
  extractTrackPoints,
  findLastPositiveDistance,
  getActivityName,
} from './extract'
import { fitFontSize, formatShareDuration, truncateText } from './format'
import { projectElevationProfile, projectTrack } from './projection'

const BOX = {
  x: 0,
  y: 0,
  width: 1000,
  height: 1000 
}

function makeFit(overrides: Record<string, unknown> = {}): ParsedFit {
  return {
    sessions: [{
      total_distance: 12.5,
      total_ascent: 0.85,
      total_timer_time: 5400,
      start_time: new Date(2026, 0, 5, 8, 0, 0),
    }],
    records: [
      {
        timestamp: new Date(2026, 0, 5, 8, 0, 0),
        position_lat: 24.0,
        position_long: 121.0,
        distance: 0,
        altitude: 2.0 
      },
      {
        timestamp: new Date(2026, 0, 5, 8, 30, 0),
        position_lat: 24.01,
        position_long: 121.01,
        distance: 6,
        enhanced_altitude: 3.5 
      },
      {
        timestamp: new Date(2026, 0, 5, 9, 0, 0),
        position_lat: 24.02,
        position_long: 121.0,
        distance: 12.5,
        altitude: 2.5 
      },
    ],
    ...overrides,
  } as unknown as ParsedFit
}

describe('extractShareStats', () => {
  it('converts km values to meters and reads session data', () => {
    const stats = extractShareStats(makeFit(), 'Morning Hike.fit')
    expect(stats.distanceKm).toBe(12.5)
    expect(stats.ascentM).toBeCloseTo(850)
    expect(stats.durationSec).toBe(5400)
    expect(stats.activityName).toBe('Morning Hike')
  })

  it('falls back to last record distance, record timestamps and fallback name', () => {
    const fit = makeFit({ sessions: [] })
    const stats = extractShareStats(fit, undefined, 'Activity')
    expect(stats.distanceKm).toBe(12.5)
    expect(stats.durationSec).toBe(3600)
    expect(stats.ascentM).toBeNull()
    expect(stats.activityName).toBe('Activity')
  })

  it('finds the last finite positive record distance when the final record has none', () => {
    expect(findLastPositiveDistance([{ distance: 1 }, { distance: 5 }, {}, { distance: NaN }])).toBe(5)
    expect(findLastPositiveDistance([])).toBe(0)
    const fit = makeFit({
      sessions: [],
      records: [{ distance: 3 }, { distance: 7.5 }, { position_lat: 1 }],
    })
    expect(extractShareStats(fit).distanceKm).toBe(7.5)
  })

  it('handles 200k records without a call stack overflow', () => {
    const records = Array.from({ length: 200_000 }, (_, i) => ({
      distance: i / 1000,
      altitude: 1 + ((i % 1000) / 1000),
      position_lat: 24,
      position_long: 121,
    }))
    const fit = makeFit({ records })
    expect(() => extractShareStats(fit)).not.toThrow()
    expect(() => extractElevationSamples(fit)).not.toThrow()
    expect(extractTrackPoints(fit)).toHaveLength(2000)
  })

  it('strips only the final extension from the file name', () => {
    expect(getActivityName('a.b.gpx', 'x')).toBe('a.b')
    expect(getActivityName('   ', 'x')).toBe('x')
  })
})

describe('extractTrackPoints', () => {
  it('filters invalid coordinates', () => {
    const fit = makeFit({
      records: [
        {
          position_lat: 24,
          position_long: 121 
        },
        {
          position_lat: undefined,
          position_long: 121 
        },
        {
          position_lat: 999,
          position_long: 121 
        },
        {
          position_lat: NaN,
          position_long: 121 
        },
      ],
    })
    expect(extractTrackPoints(fit)).toEqual([{
      lat: 24,
      lng: 121 
    }])
  })

  it('downsamples large tracks keeping first and last point', () => {
    const records = Array.from({ length: 10_000 }, (_, i) => ({
      position_lat: 24 + (i / 100_000),
      position_long: 121,
    }))
    const points = extractTrackPoints(makeFit({ records }))
    expect(points.length).toBe(2000)
    expect(points[0].lat).toBe(24)
    expect(points[points.length - 1].lat).toBeCloseTo(24 + (9999 / 100_000))
  })
})

describe('projectTrack', () => {
  it('returns empty for no points and centers single/identical points', () => {
    expect(projectTrack([], BOX, 10)).toEqual([])
    expect(projectTrack([{
      lat: 24,
      lng: 121 
    }], BOX, 10)).toEqual([{
      x: 500,
      y: 500 
    }])
    const same = projectTrack([{
      lat: 24,
      lng: 121 
    }, {
      lat: 24,
      lng: 121 
    }], BOX)
    expect(same).toEqual([{
      x: 500,
      y: 500 
    }, {
      x: 500,
      y: 500 
    }])
  })

  it('puts north up and keeps points inside the padded box', () => {
    const [south, north] = projectTrack([{
      lat: 24,
      lng: 121 
    }, {
      lat: 24.1,
      lng: 121 
    }], BOX, 50)
    expect(north.y).toBeLessThan(south.y)
    expect(north.y).toBeCloseTo(50)
    expect(south.y).toBeCloseTo(950)
    expect(south.x).toBeCloseTo(500)
  })

  it('applies cos(latitude) correction to keep aspect ratio', () => {
    // At 60°N, 1° lng is half the distance of 1° lat.
    const [a, b, c] = projectTrack([
      {
        lat: 59.5,
        lng: 10 
      },
      {
        lat: 60.5,
        lng: 10 
      },
      {
        lat: 59.5,
        lng: 11 
      },
    ], BOX)
    const height = Math.abs(a.y - b.y)
    const width = Math.abs(c.x - a.x)
    expect(width / height).toBeCloseTo(0.5, 1)
  })

  it('handles a perfectly horizontal track', () => {
    const points = projectTrack([{
      lat: 24,
      lng: 121 
    }, {
      lat: 24,
      lng: 121.1 
    }], BOX, 0)
    expect(points[0].y).toBeCloseTo(500)
    expect(points[1].y).toBeCloseTo(500)
    expect(points[1].x - points[0].x).toBeGreaterThan(0)
  })
})

describe('elevation profile', () => {
  it('extracts meters and distances', () => {
    const samples = extractElevationSamples(makeFit())
    expect(samples).toEqual([
      {
        distanceKm: 0,
        elevationM: 2000 
      },
      {
        distanceKm: 6,
        elevationM: 3500 
      },
      {
        distanceKm: 12.5,
        elevationM: 2500 
      },
    ])
  })

  it('projects the peak to the top of the box', () => {
    const { points, peak } = projectElevationProfile(extractElevationSamples(makeFit()), BOX)
    expect(points).toHaveLength(3)
    expect(points[0].x).toBe(0)
    expect(points[2].x).toBe(1000)
    expect(peak?.y).toBe(0)
    expect(peak?.elevationM).toBe(3500)
  })

  it('handles empty and flat input', () => {
    expect(projectElevationProfile([], BOX)).toEqual({
      points: [],
      peak: null 
    })
    const flat = projectElevationProfile([
      {
        distanceKm: 0,
        elevationM: 100 
      },
      {
        distanceKm: 1,
        elevationM: 100 
      },
    ], BOX)
    expect(flat.points.every(p => p.y === 500)).toBe(true)
  })
})

describe('downsampleKeepingPeak', () => {
  it('keeps the true highest point that LTTB would drop', () => {
    const raw: [number, number][] = Array.from({ length: 5000 }, (_, i) => [i, 100 + ((i % 7) * 3)])
    raw[2501] = [2501, 9999]
    const result = downsampleKeepingPeak(raw, 100)
    expect(result.some(([, elevation]) => elevation === 9999)).toBe(true)
    expect(result.map(p => p[0])).toEqual([...result.map(p => p[0])].sort((a, b) => a - b))
  })

  it('returns input unchanged when under the limit', () => {
    const raw: [number, number][] = [[0, 1], [1, 2]]
    expect(downsampleKeepingPeak(raw, 10)).toBe(raw)
  })
})

describe('fitFontSize', () => {
  const measure = (text: string, size: number) => text.length * size * 0.6

  it('keeps the base size when the text fits', () => {
    expect(fitFontSize('12', 300, 84, 40, measure)).toBe(84)
  })

  it('shrinks until the text fits the width', () => {
    const size = fitFontSize('12:34:56', 280, 84, 40, measure)
    expect(size).toBeLessThan(84)
    expect(measure('12:34:56', size)).toBeLessThanOrEqual(280)
  })

  it('never goes below the minimum size', () => {
    expect(fitFontSize('123456789012345', 100, 84, 40, measure)).toBe(40)
  })
})

describe('format helpers', () => {
  it('formats duration', () => {
    expect(formatShareDuration(5400)).toBe('1:30:00')
    expect(formatShareDuration(65)).toBe('0:01:05')
  })

  it('truncates long text with an ellipsis', () => {
    const measure = (value: string) => value.length * 10
    expect(truncateText('short', 100, measure)).toBe('short')
    const result = truncateText('a very long activity name', 100, measure)
    expect(result.endsWith('…')).toBe(true)
    expect(measure(result)).toBeLessThanOrEqual(100)
  })
})
