import { VIDEO_TEMPLATES } from './index'
import { describe, expect, it } from 'vitest'
import type { ShareRenderData } from '../../shareImage/types'
import type { ShareVideoOptions, VideoTrackPosition } from '../types'
import { MARKER_OUTER_RADIUS, MIN_VERTICAL_MARGIN, planRouteLayout, POP_PEAK, ROUTE_VIDEO_HEIGHT } from './routeAnimation'

const tallTrack = Array.from({ length: 20 }, (_, i) => ({
  lat: 24 + ((i / 19) * 0.1),
  lng: 121 + (((Math.sin(i) * 0.1) + (i / 19)) * 0.01),
}))
const wideTrack = Array.from({ length: 20 }, (_, i) => ({
  lat: 24 + ((i / 19) * 0.005),
  lng: 121 + (((Math.sin(i) * 0.1) + (i / 19)) * 0.2),
}))

const data = (trackPoints: ShareRenderData['trackPoints'] = tallTrack): ShareRenderData => ({
  stats: {
    distanceKm: 12.3,
    ascentM: 800,
    durationSec: 7200,
    maxElevationM: 3000,
    avgHeartRate: 140,
    avgPaceSecPerKm: 400,
    avgSpeedKmh: 9,
    activityName: 'Hike',
  },
  trackPoints,
  elevationSamples: [],
})

function options(overrides: Partial<ShareVideoOptions> = {}): ShareVideoOptions {
  return {
    trackColor: 'gold',
    textColor: 'white',
    markerColor: 'white',
    overlayTextColor: 'white',
    baseRouteColors: {
      light: 'lightgray',
      dark: 'dimgray',
      image: 'white',
    },
    backgroundColors: {
      light: 'whitesmoke',
      dark: 'black',
    },
    fonts: {
      text: 'sans-serif',
      numeric: 'monospace',
    },
    labels: {
      distance: 'Distance',
      ascent: 'Ascent',
      time: 'Time',
      avgPace: 'Pace',
      avgSpeed: 'Speed',
      avgHeartRate: 'HR',
      maxElevation: 'Max',
      pace: 'Pace now',
      speed: 'Speed now',
      heartRate: 'HR now',
    },
    title: 'Title',
    background: { kind: 'dark' },
    statKeys: ['distance', 'ascent', 'duration'],
    durationMs: 10000,
    ...overrides,
  }
}

function createRecordingContext() {
  const calls: unknown[][] = []
  const target: Record<string, unknown> = {}
  const ctx = new Proxy(target, {
    get(_, prop: string) {
      if (prop === 'measureText') {
        return (text: string) => ({ width: text.length * 10 })
      }
      if (prop in target) {
        return target[prop]
      }
      return (...args: unknown[]) => {
        calls.push([prop, ...args])
      }
    },
    set(_, prop: string, value) {
      target[prop] = value
      calls.push(['set', prop, value])
      return true
    },
  })
  return {
    ctx: ctx as unknown as CanvasRenderingContext2D,
    calls,
  }
}

const POSITIONS: VideoTrackPosition[] = ['top', 'center', 'bottom']
const template = VIDEO_TEMPLATES.routeOnly

/** Top / bottom of the route's ink at the pop's peak, computed from the final points alone. */
function peakEdges(layout: ReturnType<typeof planRouteLayout>) {
  const ys = layout.points.map(p => p.y)
  // Ink reaches MARKER_OUTER_RADIUS (36) beyond the points; the pop scales it around the route's center.
  const top = Math.min(...ys) - MARKER_OUTER_RADIUS
  const bottom = Math.max(...ys) + MARKER_OUTER_RADIUS
  const c = layout.routeCenter.y
  return {
    top: c + ((top - c) * POP_PEAK),
    bottom: c + ((bottom - c) * POP_PEAK),
  }
}

function range(values: number[]) {
  return Math.max(...values) - Math.min(...values)
}

const ringTrack = Array.from({ length: 40 }, (_, i) => ({
  lat: 24 + (Math.sin((i / 39) * Math.PI * 2) * 0.02),
  lng: 121 + (Math.cos((i / 39) * Math.PI * 2) * 0.02),
}))
// Regression: a very flat route whose size is set by its width; float error once shrank it to a dot.
const flatTrack = Array.from({ length: 40 }, (_, i) => ({
  lat: 24 + (Math.sin(i) * 0.0005),
  lng: 121 + ((i / 40) * 0.3),
}))

const layoutFor = (points: ShareRenderData['trackPoints'], position: VideoTrackPosition) =>
  planRouteLayout(data(points), options(), {
    showTitle: false,
    verticalAnchor: position,
  }, 0)

describe('routeOnly layout', () => {
  const tracks = {
    tall: tallTrack,
    wide: wideTrack,
    flat: flatTrack,
    ring: ringTrack,
  }

  for (const [name, points] of Object.entries(tracks)) {
    for (const position of POSITIONS) {
      it(`places a ${name} route at ${position} with its peak ink on the margin`, () => {
        const edges = peakEdges(layoutFor(points, position))
        const bottomGap = ROUTE_VIDEO_HEIGHT - edges.bottom
        expect(edges.top).toBeGreaterThanOrEqual(MIN_VERTICAL_MARGIN - 1e-6)
        expect(bottomGap).toBeGreaterThanOrEqual(MIN_VERTICAL_MARGIN - 1e-6)
        if (position === 'top') {
          expect(edges.top).toBeCloseTo(MIN_VERTICAL_MARGIN, 3)
        } else if (position === 'bottom') {
          expect(bottomGap).toBeCloseTo(MIN_VERTICAL_MARGIN, 3)
        } else {
          expect(Math.abs(edges.top - bottomGap)).toBeLessThan(1e-6)
        }
      })

      it(`keeps the size of a ${name} route the same at ${position} as at center`, () => {
        const centred = layoutFor(points, 'center').points
        const moved = layoutFor(points, position).points
        expect(range(moved.map(p => p.x))).toBeCloseTo(range(centred.map(p => p.x)), 6)
        expect(range(moved.map(p => p.y))).toBeCloseTo(range(centred.map(p => p.y)), 6)
        expect(range(moved.map(p => p.x))).toBeGreaterThan(1)
      })
    }
  }

  it('orders top < center < bottom', () => {
    const centers = POSITIONS.map(position => layoutFor(tallTrack, position).routeCenter.y)
    expect(centers[0]).toBeLessThan(centers[1])
    expect(centers[1]).toBeLessThan(centers[2])
  })
})

describe('routeOnly template', () => {
  it('declares 1080x1920 @30fps, 6-30s, track requirement and no text', () => {
    expect(template.size).toEqual({
      width: 1080,
      height: 1920,
    })
    expect(template.fps).toBe(30)
    expect(template.duration).toEqual({
      minMs: 6000,
      maxMs: 30000,
      stepMs: 1000,
      defaultMs: 10000,
    })
    expect(template.requirements).toEqual(['track'])
    expect(template.showsText).toBe(false)
    expect(template.supportsTrackPosition).toBe(true)
  })

  it('only routeOnly supports track position', () => {
    expect(VIDEO_TEMPLATES.routeReveal.supportsTrackPosition).toBe(false)
    expect(VIDEO_TEMPLATES.routeRevealIcons.supportsTrackPosition).toBe(false)
  })

  const lightImage = {
    kind: 'image' as const,
    image: {} as CanvasImageSource,
    imageWidth: 100,
    imageHeight: 100,
    transform: {
      zoom: 1,
      centerX: 0.5,
      centerY: 0.5,
    },
  }

  it.each(POSITIONS)('draws every time point on every background without throwing (%s)', (trackPosition) => {
    for (const background of [{ kind: 'light' as const }, { kind: 'dark' as const }, lightImage]) {
      const renderer = template.createRenderer(data(), options({
        trackPosition,
        background,
      }))
      for (const t of [0, 250, 3000, 6800, 10000, -50, 99999]) {
        const { ctx, calls } = createRecordingContext()
        expect(() => renderer.drawFrame(ctx, t)).not.toThrow()
        expect(calls.length).toBeGreaterThan(0)
      }
    }
  })

  it('does not throw for degenerate tracks', () => {
    for (const trackPoints of [[], [{
      lat: 1,
      lng: 1,
    }]]) {
      const renderer = template.createRenderer(data(trackPoints), options())
      expect(() => renderer.drawFrame(createRecordingContext().ctx, 5000)).not.toThrow()
    }
  })

  it('is deterministic and independent of call order', () => {
    const renderer = template.createRenderer(data(), options({ trackPosition: 'bottom' }))
    const record = (t: number) => {
      const { ctx, calls } = createRecordingContext()
      renderer.drawFrame(ctx, t)
      return JSON.stringify(calls)
    }
    const a = record(3000)
    record(9000)
    record(0)
    expect(record(3000)).toBe(a)
    expect(record(0)).not.toBe(a)
  })

  it('never draws text, even with a title and stats set', () => {
    const renderer = template.createRenderer(data(), options({
      title: 'My hike',
      statKeys: ['distance', 'ascent', 'duration', 'pace'],
    }))
    for (const t of [0, 3000, 6800, 7500, 10000]) {
      const { ctx, calls } = createRecordingContext()
      renderer.drawFrame(ctx, t)
      expect(calls.filter(call => call[0] === 'fillText' || call[0] === 'strokeText')).toEqual([])
    }
  })

  it('draws the route at clearly different heights for top, center and bottom', () => {
    const startDotY = (trackPosition: VideoTrackPosition) => {
      const renderer = template.createRenderer(data(), options({ trackPosition }))
      const { ctx, calls } = createRecordingContext()
      renderer.drawFrame(ctx, 10000)
      return calls.find(call => call[0] === 'arc')?.[2] as number
    }
    const [top, center, bottom] = POSITIONS.map(startDotY)
    expect(center - top).toBeGreaterThan(100)
    expect(bottom - center).toBeGreaterThan(100)
  })

  it('defaults to center when no position is given', () => {
    const record = (trackPosition?: VideoTrackPosition) => {
      const { ctx, calls } = createRecordingContext()
      template.createRenderer(data(), options({ trackPosition })).drawFrame(ctx, 5000)
      return JSON.stringify(calls)
    }
    expect(record(undefined)).toBe(record('center'))
  })
})
