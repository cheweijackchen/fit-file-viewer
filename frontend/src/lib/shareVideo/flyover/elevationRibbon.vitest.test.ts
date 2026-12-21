import { describe, expect, it } from 'vitest'
import { createElevationRibbonOverlay } from './elevationRibbonOverlay'
import { createRibbonReader, ribbonTotalKm } from './elevationRibbonState'
import { createRecordingContext } from './overlayTestContext'
import type { ShareRenderData } from '../../shareImage/types'
import type { ShareVideoOptions, VideoContext2D } from '../types'

const SIZE = {
  width: 1080,
  height: 1920 
}

function makeData(withTimeline: boolean, withProfile = true): ShareRenderData {
  return {
    stats: {
      distanceKm: 4,
      ascentM: 90,
      durationSec: 2400,
      maxElevationM: 1300,
      avgHeartRate: 95,
      avgPaceSecPerKm: 600,
      avgSpeedKmh: 6,
      activityName: 'Hike',
    },
    trackPoints: Array.from({ length: 5 }, (_, i) => ({
      lat: 24 + (i * 0.01),
      lng: 121 
    })),
    timeline: withTimeline
      ? Array.from({ length: 5 }, (_, i) => ({
        elapsedSec: i * 600,
        distanceKm: i,
        heartRate: 100,
        altitudeM: 1000 + (i * 100) 
      }))
      : undefined,
    elevationSamples: withProfile
      ? [0, 1, 2, 3, 4].map(i => ({
        distanceKm: i,
        elevationM: 1000 + (i * 50) 
      }))
      : [],
  }
}

const options = {
  trackColor: 'gold',
  overlayTextColor: 'white',
  backgroundColors: {
    light: 'whitesmoke',
    dark: 'black' 
  },
  fonts: {
    text: 'sans-serif',
    numeric: 'monospace' 
  },
  title: 'Peak',
} as unknown as ShareVideoOptions

function recordingContext() {
  const texts: string[] = []
  const state: Record<string, unknown> = {
    canvas: { width: SIZE.width },
    globalAlpha: 1 
  }
  const ctx = new Proxy(state, {
    get(target, prop: string) {
      if (prop === 'fillText') {
        return (text: string) => texts.push(text)
      }
      if (prop === 'measureText') {
        return (text: string) => ({ width: text.length * 10 })
      }
      if (prop === 'createLinearGradient') {
        return () => ({ addColorStop: () => undefined })
      }
      return prop in target ? target[prop] : () => undefined
    },
    set(target, prop: string, value) {
      target[prop] = value
      return true
    },
  }) as unknown as VideoContext2D
  return {
    ctx,
    texts 
  }
}

describe('createRibbonReader', () => {
  it('reads walked distance and altitude from the timeline', () => {
    const reader = createRibbonReader(makeData(true), 20000)
    const reading = reader.readAt(0.5)
    expect(reading.walkedKm).toBeCloseTo(2, 1)
    expect(reading.elevationM).toBeCloseTo(1200, 0)
  })

  it('falls back to progress × total and the profile without a timeline', () => {
    const reading = createRibbonReader(makeData(false), 20000).readAt(0.5)
    expect(reading.walkedKm).toBeCloseTo(2)
    expect(reading.elevationM).toBeCloseTo(1100)
  })

  it('reads the elapsed time from the timeline, else progress × total time', () => {
    expect(createRibbonReader(makeData(true), 20000).readAt(0.5).elapsedSec).toBeCloseTo(1200, 0)
    expect(createRibbonReader(makeData(false), 20000).readAt(0.5).elapsedSec).toBeCloseTo(1200)
    const data = makeData(false)
    const noDuration = {
      ...data,
      stats: {
        ...data.stats,
        durationSec: 0 
      } 
    }
    expect(createRibbonReader(noDuration, 20000).readAt(0.5).elapsedSec).toBeNull()
  })

  it('ends on the total at progress 1', () => {
    expect(createRibbonReader(makeData(false), 20000).readAt(1).walkedKm).toBe(4)
  })

  it('takes the total from the samples when the stats have none', () => {
    const data = makeData(false)
    expect(ribbonTotalKm({
      ...data,
      stats: {
        ...data.stats,
        distanceKm: 0 
      } 
    })).toBe(4)
  })
})

describe('createElevationRibbonOverlay', () => {
  const frame = {
    progress: 1,
    bearingDeg: 0,
    markerAlpha: 1,
  }

  it('draws the title, the summary and the card', () => {
    const { ctx, texts } = recordingContext()
    createElevationRibbonOverlay()({
      data: makeData(false),
      options,
      size: SIZE,
      durationMs: 20000 
    }).draw(ctx, 0, frame)
    expect(texts).toContain('Peak')
    expect(texts).toContain('0:40:00')
    expect(texts.some(t => t.includes(' · '))).toBe(false)
    expect(texts).toContain('0 km')
    expect(texts).toContain('4.00 km')
    expect(texts).toContain('1,200 m')
  })

  it('shows the elapsed time at the flown point under the title, not the trip total', () => {
    const overlay = createElevationRibbonOverlay()({
      data: makeData(true),
      options,
      size: SIZE,
      durationMs: 20000
    })
    const half = recordingContext()
    overlay.draw(half.ctx, 0, {
      ...frame,
      progress: 0.5
    })
    expect(half.texts).toContain('0:20:00')
    const end = recordingContext()
    overlay.draw(end.ctx, 0, frame)
    expect(end.texts).toContain('0:40:00')
  })

  it('omits the title when there is none and the card when there is no profile', () => {
    const { ctx, texts } = recordingContext()
    createElevationRibbonOverlay()({
      data: makeData(false, false),
      options: {
        ...options,
        title: null 
      },
      size: SIZE,
      durationMs: 20000 
    }).draw(ctx, 0, frame)
    expect(texts).toEqual(['0:40:00'])
  })

  it('keeps every text at least 11 design units (about 29 px at 1080 wide)', () => {
    const recording = createRecordingContext()
    createElevationRibbonOverlay()({
      data: makeData(true),
      options: {
        ...options,
        labels: {} 
      } as unknown as ShareVideoOptions,
      size: SIZE,
      durationMs: 20000 
    }).draw(recording.ctx, 10000, {
      progress: 0.5,
      bearingDeg: 0,
      markerAlpha: 1,
    })
    const sizes = recording.fontSizes()
    expect(sizes.length).toBeGreaterThan(0)
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(((11 / 405) * 1080) - 1e-9)
  })
})
