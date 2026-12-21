import { afterEach, describe, expect, it, vi } from 'vitest'
import { computeFlyoverSegments } from './flyoverTimeline'
import { createFlyoverHudOverlay } from './hudOverlay'
import { createRecordingContext, makeOverlayTestData, OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE } from './overlayTestContext'

const DURATION_MS = 30000
const segments = computeFlyoverSegments(DURATION_MS)
const midTravel = (segments.introEnd + segments.travelEnd) / 2

const MOMENTS: [string, number, number][] = [
  ['start', 0, 0],
  ['intro', segments.introEnd / 2, 0],
  ['travel', midTravel, 0.5],
  ['end of travel', segments.travelEnd, 1],
  ['outro', (segments.travelEnd + segments.outroEnd) / 2, 1],
  ['flat transition', (segments.outroEnd + segments.flatTransitionEnd) / 2, 1],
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
  ['no timeline', {
    timeline: false,
    heartRate: false 
  }],
  ['no timeline and no elevation', {
    timeline: false,
    heartRate: false,
    elevation: false 
  }],
] as const

function drawAt(data: ReturnType<typeof makeOverlayTestData>, tMs: number, progress: number, markerAlpha = 1) {
  const recording = createRecordingContext()
  createFlyoverHudOverlay()({
    data,
    options: OVERLAY_TEST_OPTIONS,
    size: OVERLAY_TEST_SIZE,
    durationMs: DURATION_MS 
  }).draw(recording.ctx, tMs, {
    progress,
    bearingDeg: 48,
    markerAlpha,
  })
  return recording
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createFlyoverHudOverlay', () => {
  describe.each(CASES)('with %s', (_name, dataOptions) => {
    const data = makeOverlayTestData(dataOptions)

    it.each(MOMENTS)('draws the %s without throwing', (_moment, tMs, progress) => {
      expect(() => drawAt(data, tMs, progress)).not.toThrow()
    })
  })

  it('draws nothing at the very start (the HUD fades in during the intro)', () => {
    expect(drawAt(makeOverlayTestData({
      timeline: true,
      heartRate: true 
    }), 0, 0).calls).toHaveLength(0)
  })

  it('shows the live readouts, the compass bearing and the final values on the thumbnail', () => {
    const data = makeOverlayTestData({
      timeline: true,
      heartRate: true 
    })
    expect(drawAt(data, midTravel, 0.5).texts().join(' ')).toContain('048° NE')
    const thumbnail = drawAt(data, segments.holdEnd, 1).texts()
    expect(thumbnail).toContain('4.00')
    expect(thumbnail).toContain('0:40:00')
  })

  it('keeps every text at least 11 design units (about 29 px at 1080 wide)', () => {
    const data = makeOverlayTestData({
      timeline: true,
      heartRate: true 
    })
    const sizes = drawAt(data, midTravel, 0.5).fontSizes()
    expect(sizes.length).toBeGreaterThan(0)
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(((11 / 405) * 1080) - 1e-9)
  })

  describe('the frame around the moving point and its climb', () => {
    const data = makeOverlayTestData({
      timeline: true,
      heartRate: true 
    })
    const climb = (texts: string[]) => texts.filter(text => text.startsWith('+') && text.endsWith(' m'))

    it('is drawn in the middle of the travel', () => {
      expect(climb(drawAt(data, midTravel, 0.5).texts())).toHaveLength(1)
    })

    it('is not drawn in the intro, the outro or the flat view', () => {
      expect(climb(drawAt(data, segments.introEnd, 0).texts())).toHaveLength(0)
      expect(climb(drawAt(data, (segments.travelEnd + segments.outroEnd) / 2, 1).texts())).toHaveLength(0)
      expect(climb(drawAt(data, segments.holdEnd, 1).texts())).toHaveLength(0)
    })

    it('fades with the marker: not drawn while terrain hides the point', () => {
      expect(climb(drawAt(data, midTravel, 0.5, 0).texts())).toHaveLength(0)
    })

    it('is not drawn without elevation data (no climb to show)', () => {
      const flat = makeOverlayTestData({
        timeline: false,
        heartRate: false,
        elevation: false 
      })
      expect(climb(drawAt(flat, midTravel, 0.5).texts())).toHaveLength(0)
    })
  })
})
