import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computeFlyoverSegments } from './flyoverTimeline'
import { hudAreas, computeHudLayout } from './hudLayout'
import { createFlyoverHudOverlay } from './hudOverlay'
import { createRecordingContext, makeOverlayTestData, OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE } from './overlayTestContext'
import { createFlyoverPulseOverlay } from './pulseOverlay'
import type { ShareRenderData } from '../../shareImage/types'

const DURATION_MS = 30000
const segments = computeFlyoverSegments(DURATION_MS)
const MOMENTS: [string, number, number][] = [
  ['travel', (segments.introEnd + segments.travelEnd) / 2, 0.5],
  ['thumbnail', segments.holdEnd, 1],
]

/** A route with GPS but not a single distance: nothing that is derived from one exists. */
function withoutDistance(timeline: boolean, heartRate: boolean, durationSec = 2400): ShareRenderData {
  const data = makeOverlayTestData({
    timeline,
    heartRate,
    elevation: false,
  })
  return {
    ...data,
    stats: {
      ...data.stats,
      distanceKm: 0,
      durationSec,
      avgPaceSecPerKm: null,
      avgSpeedKmh: null,
    },
  }
}

function textsOf(factory: typeof createFlyoverHudOverlay, data: ShareRenderData, tMs: number, progress: number) {
  const recording = createRecordingContext()
  factory()({
    data,
    options: OVERLAY_TEST_OPTIONS,
    size: OVERLAY_TEST_SIZE,
    durationMs: DURATION_MS,
  }).draw(recording.ctx, tMs, {
    progress,
    bearingDeg: 48,
    markerAlpha: 1,
  })
  return recording.texts()
}

const distanceTexts = (texts: string[]) => texts.filter(text => /km|0\.00|Distance/.test(text))

beforeEach(() => {
  vi.stubGlobal('Path2D', class {})
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe.each([true, false])('an activity without distance (timeline %s)', (timeline) => {
  it.each(MOMENTS)('has no distance on the HUD: %s', (_moment, tMs, progress) => {
    const texts = textsOf(createFlyoverHudOverlay, withoutDistance(timeline, true), tMs, progress)
    // Without a timeline and a profile there may be nothing left to read at all.
    expect(texts.length > 0 || !timeline).toBe(true)
    expect(distanceTexts(texts)).toEqual([])
  })

  it.each(MOMENTS)('has no distance on the pulse overlay: %s', (_moment, tMs, progress) => {
    for (const heartRate of [true, false]) {
      const texts = textsOf(createFlyoverPulseOverlay, withoutDistance(timeline, heartRate), tMs, progress)
      expect(distanceTexts(texts)).toEqual([])
      expect(texts.filter(text => text.includes('·') || text === '')).toEqual([])
    }
  })

  it('leaves no lone pace caption when there is neither distance, time nor heart rate', () => {
    const texts = textsOf(createFlyoverPulseOverlay, withoutDistance(timeline, false, 0), segments.holdEnd, 1)
    expect(texts).toEqual(['Long walk'])
  })
})

describe('hudAreas without distance', () => {
  it('keeps no room for the distance bar', () => {
    const layout = computeHudLayout(OVERLAY_TEST_SIZE)
    const visibility = {
      base: 1,
      follow: 0,
      frame: 0,
    }
    expect(hudAreas(layout, visibility, true, false)).toHaveLength(2)
    expect(hudAreas(layout, visibility, true, true)).toHaveLength(3)
  })
})
