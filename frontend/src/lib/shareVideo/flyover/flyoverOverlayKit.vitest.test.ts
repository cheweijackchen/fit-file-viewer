import { describe, expect, it, vi } from 'vitest'
import { applyTextShadow, createOverlaySampler, drawScrim, projectTrack, type ScrimPlan } from './flyoverOverlayKit'
import { computeFlyoverSegments } from './flyoverTimeline'
import type { ShareRenderData, TrackTimelinePoint } from '../../shareImage/types'
import type { ShareVideoOptions, VideoContext2D } from '../types'

const POINTS = 11
const DURATION_MS = 20000

const timeline: TrackTimelinePoint[] = Array.from({ length: POINTS }, (_, i) => ({
  elapsedSec: i * 60,
  distanceKm: i * 0.1,
  heartRate: 100 + i,
  altitudeM: 1000 + (i * 10),
}))

const data: ShareRenderData = {
  stats: {
    distanceKm: 1,
    ascentM: 100,
    durationSec: 600,
    maxElevationM: 1100,
    avgHeartRate: 105,
    avgPaceSecPerKm: 600,
    avgSpeedKmh: 6,
    activityName: 'Hike',
  },
  trackPoints: Array.from({ length: POINTS }, (_, i) => ({
    lat: 24 + (i * 0.001),
    lng: 121 
  })),
  timeline,
  elevationSamples: [],
}

const options = {
  backgroundColors: {
    light: 'white',
    dark: '#102030' 
  } 
} as ShareVideoOptions

describe('projectTrack', () => {
  it('projects the track into local meters starting at the origin', () => {
    const points = projectTrack(data)
    expect(points).toHaveLength(POINTS)
    expect(points[0].x).toBeCloseTo(0)
    expect(points[0].y).toBeCloseTo(0)
    expect(Math.hypot(points[1].x, points[1].y)).toBeGreaterThan(100)
  })

  it('returns nothing for an empty track', () => {
    expect(projectTrack({
      ...data,
      trackPoints: [] 
    })).toEqual([])
  })
})

describe('createOverlaySampler', () => {
  const sampler = createOverlaySampler(data, DURATION_MS)

  it('exposes the flyover segments of the video length', () => {
    expect(sampler.segments).toEqual(computeFlyoverSegments(DURATION_MS))
  })

  it('samples the activity, including the current altitude, at a route progress', () => {
    expect(sampler.sampleAt(0)?.altitudeM).toBe(1000)
    expect(sampler.sampleAt(1)?.altitudeM).toBe(1100)
    expect(sampler.sampleAt(0.5)?.altitudeM).toBeCloseTo(1050, 5)
    expect(sampler.sampleAt(0.5)?.distanceKm).toBeCloseTo(0.5, 5)
  })

  it('has no samples without a per-point timeline', () => {
    const bare = createOverlaySampler({
      ...data,
      timeline: undefined 
    }, DURATION_MS)
    expect(bare.series).toBeNull()
    expect(bare.sampleAt(0.5)).toBeNull()
  })
})

describe('drawScrim', () => {
  function recordingContext() {
    const gradient = { addColorStop: vi.fn() }
    const ctx = {
      createLinearGradient: vi.fn(() => gradient),
      createRadialGradient: vi.fn(() => gradient),
      fillRect: vi.fn(),
      fillStyle: '' as unknown,
    }
    return {
      ctx: ctx as unknown as VideoContext2D,
      raw: ctx,
      gradient 
    }
  }

  it('fills a linear band across the frame width, strong at the chosen end', () => {
    const { ctx, raw, gradient } = recordingContext()
    const scrim: ScrimPlan = {
      kind: 'linear',
      top: 0,
      bottom: 300,
      strongEnd: 'top',
      alpha: 0.5 
    }
    drawScrim(ctx, scrim, options, 1080)
    expect(raw.fillRect).toHaveBeenCalledWith(0, 0, 1080, 300)
    expect(gradient.addColorStop.mock.calls[0][0]).toBe(0)
    expect(gradient.addColorStop.mock.calls[0][1]).not.toBe(gradient.addColorStop.mock.calls[1][1])
  })

  it('fills the square around a radial spot', () => {
    const { ctx, raw } = recordingContext()
    drawScrim(ctx, {
      kind: 'radial',
      cx: 500,
      cy: 900,
      radius: 100,
      alpha: 0.4 
    }, options, 1080)
    expect(raw.fillRect).toHaveBeenCalledWith(400, 800, 200, 200)
  })
})

describe('applyTextShadow', () => {
  it('scales the blur by the canvas / video width ratio', () => {
    const full = { canvas: { width: 1080 } } as unknown as VideoContext2D
    const half = { canvas: { width: 540 } } as unknown as VideoContext2D
    applyTextShadow(full, options, 1080)
    applyTextShadow(half, options, 1080)
    expect(full.shadowBlur).toBe(14)
    expect(half.shadowBlur).toBe(7)
    expect(half.shadowOffsetY).toBe(1)
    expect(full.shadowColor).toContain('16, 32, 48')
  })
})
