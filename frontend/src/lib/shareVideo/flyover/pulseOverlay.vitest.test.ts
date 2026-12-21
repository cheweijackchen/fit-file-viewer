import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computeFlyoverSegments } from './flyoverTimeline'
import { createRecordingContext, makeOverlayTestData, OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE } from './overlayTestContext'
import { createFlyoverPulseOverlay } from './pulseOverlay'

const DURATION_MS = 30000
const segments = computeFlyoverSegments(DURATION_MS)

const MOMENTS: [string, number, number][] = [
  ['start', 0, 0],
  ['intro', segments.introEnd / 2, 0],
  ['travel', (segments.introEnd + segments.travelEnd) / 2, 0.5],
  ['end of travel', segments.travelEnd, 1],
  ['outro', (segments.travelEnd + segments.outroEnd) / 2, 1],
  ['hold', segments.holdEnd - 100, 1],
  ['thumbnail', segments.holdEnd, 1],
]

const CASES = [
  ['a timeline with heart rate', {
    timeline: true,
    heartRate: true 
  }],
  ['a timeline without heart rate', {
    timeline: true,
    heartRate: false 
  }],
  ['no timeline, only the average heart rate', {
    timeline: false,
    heartRate: true 
  }],
  ['no timeline and no heart rate', {
    timeline: false,
    heartRate: false 
  }],
] as const

function drawAt(data: ReturnType<typeof makeOverlayTestData>, tMs: number, progress: number, title: string | null = 'Long walk') {
  const recording = createRecordingContext()
  createFlyoverPulseOverlay()({
    data,
    options: {
      ...OVERLAY_TEST_OPTIONS,
      title 
    },
    size: OVERLAY_TEST_SIZE,
    durationMs: DURATION_MS 
  }).draw(recording.ctx, tMs, {
    progress,
    bearingDeg: 0,
    markerAlpha: 1,
  })
  return recording
}

beforeEach(() => {
  vi.stubGlobal('Path2D', class {})
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createFlyoverPulseOverlay', () => {
  describe.each(CASES)('with %s', (_name, dataOptions) => {
    const data = makeOverlayTestData(dataOptions)

    it.each(MOMENTS)('draws the %s without throwing', (_moment, tMs, progress) => {
      expect(() => drawAt(data, tMs, progress)).not.toThrow()
    })
  })

  it('keeps every text at least 11 design units (about 29 px at 1080 wide)', () => {
    const data = makeOverlayTestData({
      timeline: true,
      heartRate: true 
    })
    const sizes = drawAt(data, (segments.introEnd + segments.travelEnd) / 2, 0.5).fontSizes()
    expect(sizes.length).toBeGreaterThan(0)
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(((11 / 405) * 1080) - 1e-9)
  })

  it('draws without a title', () => {
    const data = makeOverlayTestData({
      timeline: true,
      heartRate: true 
    })
    expect(drawAt(data, segments.holdEnd, 1, null).texts()).not.toContain('Long walk')
  })

  it('shows the live heart rate with its zone code while flying and the average at the end', () => {
    const data = makeOverlayTestData({
      timeline: true,
      heartRate: true 
    })
    const flying = drawAt(data, (segments.introEnd + segments.travelEnd) / 2, 0.5).texts()
    expect(flying).toContain('bpm')
    expect(flying.some(text => /^Z\d$/.test(text))).toBe(true)
    expect(drawAt(data, segments.holdEnd, 1).texts()).toContain('138')
  })

  it('shows the pace and no zone code without heart rate', () => {
    const texts = drawAt(makeOverlayTestData({
      timeline: true,
      heartRate: false 
    }), segments.holdEnd, 1).texts()
    expect(texts).toContain('/km')
    expect(texts.some(text => /^Z\d$/.test(text))).toBe(false)
  })
})
