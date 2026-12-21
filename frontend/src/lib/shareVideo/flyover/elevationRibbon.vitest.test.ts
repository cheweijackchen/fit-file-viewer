import { describe, expect, it } from 'vitest'
import { createElevationRibbonOverlay } from './elevationRibbonOverlay'
import { createRibbonReader, ribbonTotalKm } from './elevationRibbonState'
import { createRecordingContext, OVERLAY_TEST_OPTIONS } from './overlayTestContext'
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

describe('elevation → total ascent swap', () => {
  const DURATION = 20000
  const withAscent = {
    ...options,
    labels: { ascent: 'Ascent' } 
  } as unknown as ShareVideoOptions

  function drawAt(tMs: number, data = makeData(true), opts = withAscent) {
    const overlay = createElevationRibbonOverlay()({
      data,
      options: opts,
      size: SIZE,
      durationMs: DURATION 
    })
    const recording = createRecordingContext()
    overlay.draw(recording.ctx, tMs, {
      progress: 1,
      bearingDeg: 0,
      markerAlpha: 1 
    })
    return recording
  }

  function travelEnd() {
    return createRibbonReader(makeData(true), DURATION).travelEndMs
  }

  it('shows the elevation and no ascent label before the walk ends', () => {
    const texts = drawAt(travelEnd() - 1).texts()
    expect(texts).toContain('1,400')
    expect(texts).not.toContain('Ascent')
    expect(texts).not.toContain('90')
  })

  it('shows the total ascent with only the arrow, no label text and not the elevation, once it has settled', () => {
    for (const tMs of [travelEnd() + 1200, DURATION]) {
      const texts = drawAt(tMs).texts()
      expect(texts).toContain('90')
      expect(texts).not.toContain('Ascent')
      expect(texts).not.toContain('1,400')
    }
  })

  it('starts the total ascent at the card edge where the elevation started, with no gap before a shorter number', () => {
    function textX(recording: ReturnType<typeof drawAt>, text: string) {
      const call = recording.calls.find(c => c.name === 'fillText' && c.args[0] === text)
      return call ? Number(call.args[1]) : NaN
    }
    const elevationX = textX(drawAt(travelEnd() - 1), '1,400')
    expect(textX(drawAt(DURATION), '90')).toBeCloseTo(elevationX)
  })

  it('draws the arrow in the track color once it settles', () => {
    const recording = drawAt(DURATION)
    expect(recording.calls.some(call => call.name === 'stroke')).toBe(true)
  })

  it('is the final state at the thumbnail time (video end)', () => {
    expect(drawAt(DURATION).texts()).toContain('90')
  })

  it('draws the same pixels for the same time, whatever was drawn before', () => {
    const overlay = createElevationRibbonOverlay()({
      data: makeData(true),
      options: withAscent,
      size: SIZE,
      durationMs: DURATION 
    })
    const frame = {
      progress: 1,
      bearingDeg: 0,
      markerAlpha: 1 
    }
    const first = createRecordingContext()
    overlay.draw(first.ctx, travelEnd() + 600, frame)
    const warm = createRecordingContext()
    overlay.draw(warm.ctx, DURATION, frame)
    const again = createRecordingContext()
    overlay.draw(again.ctx, travelEnd() + 600, frame)
    expect(again.texts()).toEqual(first.texts())
  })

  it('counts through values between 0 and the total in the middle of the swap', () => {
    const texts = drawAt(travelEnd() + 780).texts()
    const counted = texts.map(t => Number(t.replace(/,/g, ''))).filter(n => Number.isFinite(n) && n >= 0 && n <= 90 * 1.05)
    expect(counted.length).toBeGreaterThan(0)
  })

  it('keeps showing the elevation when there is no total ascent', () => {
    const data = makeData(true)
    const flat = {
      ...data,
      stats: {
        ...data.stats,
        ascentM: 0 
      } 
    }
    const texts = drawAt(DURATION, flat).texts()
    expect(texts).toContain('1,400')
    expect(texts).not.toContain('Ascent')
  })

  it('keeps every text at least 11 design units during and after the swap', () => {
    for (const offset of [100, 300, 600, 900, 1200, 5000]) {
      const sizes = drawAt(travelEnd() + offset, makeData(true), OVERLAY_TEST_OPTIONS).fontSizes()
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(((11 / 405) * 1080) - 1e-9)
    }
  })
})
