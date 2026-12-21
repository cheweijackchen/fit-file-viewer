import { getAvailableVideoTemplates, VIDEO_TEMPLATES } from './index'
import { describe, expect, it, vi } from 'vitest'
import type { ShareRenderData } from '../../shareImage/types'
import type { ShareVideoOptions } from '../types'

const data: ShareRenderData = {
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
  trackPoints: [
    {
      lat: 24,
      lng: 121 
    }, {
      lat: 24.01,
      lng: 121.01 
    }, {
      lat: 24.02,
      lng: 121.01 
    }, {
      lat: 24.03,
      lng: 121.03 
    },
  ],
  elevationSamples: [],
}

function options(overrides: Partial<ShareVideoOptions> = {}): ShareVideoOptions {
  return {
    trackColor: 'gold',
    textColor: 'white',
    markerColor: 'white',
    overlayTextColor: 'white',
    baseRouteColors: {
      light: 'lightgray',
      dark: 'dimgray',
      image: 'white' 
    },
    backgroundColors: {
      light: 'whitesmoke',
      dark: 'black' 
    },
    fonts: {
      text: 'sans-serif',
      numeric: 'monospace' 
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

/** Records every method call and property assignment on a fake 2D context. */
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
    calls 
  }
}

describe('routeReveal', () => {
  const template = VIDEO_TEMPLATES.routeReveal

  it('declares 1080x1920 @30fps with a 6-30s duration range', () => {
    expect(template.size).toEqual({
      width: 1080,
      height: 1920 
    })
    expect(template.fps).toBe(30)
    expect(template.duration).toEqual({
      minMs: 6000,
      maxMs: 30000,
      stepMs: 1000,
      defaultMs: 10000 
    })
  })

  it.each([0, 3000, 6800, 10000, -50, 99999])('draws t=%i without throwing', (t) => {
    const renderer = template.createRenderer(data, options())
    const { ctx, calls } = createRecordingContext()
    expect(() => renderer.drawFrame(ctx, t)).not.toThrow()
    expect(calls.length).toBeGreaterThan(0)
  })

  it('works on image and light backgrounds and with no title', () => {
    for (const background of [
      { kind: 'light' as const },
      {
        kind: 'image' as const,
        image: {} as CanvasImageSource,
        imageWidth: 100,
        imageHeight: 100,
        transform: {
          zoom: 1,
          centerX: 0.5,
          centerY: 0.5 
        },
      },
    ]) {
      const renderer = template.createRenderer(data, options({
        background,
        title: null 
      }))
      const { ctx } = createRecordingContext()
      expect(() => renderer.drawFrame(ctx, 3000)).not.toThrow()
    }
  })

  it('is deterministic and independent of call order', () => {
    const renderer = template.createRenderer(data, options())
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

  it('does not throw for degenerate tracks', () => {
    for (const trackPoints of [[], [{
      lat: 1,
      lng: 1 
    }], [{
      lat: 1,
      lng: 1 
    }, {
      lat: 1,
      lng: 1 
    }]]) {
      const renderer = template.createRenderer({
        ...data,
        trackPoints 
      }, options({ statKeys: [] }))
      const { ctx } = createRecordingContext()
      expect(() => renderer.drawFrame(ctx, 5000)).not.toThrow()
    }
  })

  it('does not use timers', () => {
    const now = vi.spyOn(Date, 'now')
    const renderer = template.createRenderer(data, options())
    renderer.drawFrame(createRecordingContext().ctx, 1000)
    expect(now).not.toHaveBeenCalled()
    now.mockRestore()
  })
})

/** Center of every filled circle drawn at `t` (start dot first, then the marker's glow, ring and center). */
function markerCenters(durationMs: number, t: number) {
  const renderer = template().createRenderer(data, options({ durationMs }))
  const { ctx, calls } = createRecordingContext()
  renderer.drawFrame(ctx, t)
  const arcs = calls.filter(call => call[0] === 'arc')
  return arcs.map(call => [call[1], call[2]] as [number, number])
}

function template() {
  return VIDEO_TEMPLATES.routeReveal
}

describe('routeReveal duration', () => {
  it.each([6000, 10000, 30000])('renderer reports durationMs=%i and clamps t', (durationMs) => {
    const renderer = template().createRenderer(data, options({ durationMs }))
    expect(renderer.durationMs).toBe(durationMs)
    const a = createRecordingContext()
    const b = createRecordingContext()
    renderer.drawFrame(a.ctx, durationMs)
    renderer.drawFrame(b.ctx, durationMs + 5000)
    expect(JSON.stringify(a.calls)).toBe(JSON.stringify(b.calls))
  })

  it('clamps an out-of-range duration into the template range', () => {
    expect(template().createRenderer(data, options({ durationMs: 1000 })).durationMs).toBe(6000)
    expect(template().createRenderer(data, options({ durationMs: 99000 })).durationMs).toBe(30000)
  })

  it.each([6000, 30000])('marker starts at t=500 and reaches the end at T-3500 (T=%i)', (durationMs) => {
    const startMarker = markerCenters(durationMs, 500).at(-1)
    const endMarker = markerCenters(durationMs, durationMs - 3500).at(-1)
    const lastMarker = markerCenters(durationMs, durationMs).at(-1)
    // start dot is drawn first; at t=500 the marker sits on it
    expect(startMarker).toEqual(markerCenters(durationMs, 500)[0])
    expect(endMarker).not.toEqual(startMarker)
    expect(lastMarker).toEqual(endMarker)
    // still travelling one frame before the end of travel
    expect(markerCenters(durationMs, durationMs - 3500 - 200).at(-1)).not.toEqual(endMarker)
  })

  it('travel takes T-4000ms, so equal fractions of it give equal progress', () => {
    const short = markerCenters(6000, 500 + 1000).at(-1)
    const long = markerCenters(30000, 500 + 13000).at(-1)
    expect(short).toEqual(long)
  })

  it.each([6000, 30000])('pop scale returns to 1 for the hold (T=%i)', (durationMs) => {
    const scaleAt = (t: number) => {
      const renderer = template().createRenderer(data, options({ durationMs }))
      const { ctx, calls } = createRecordingContext()
      renderer.drawFrame(ctx, t)
      return calls.filter(call => call[0] === 'scale').map(call => call[1] as number)
    }
    const popMid = Math.max(...scaleAt(durationMs - 3500 + 300))
    expect(popMid).toBeGreaterThan(1.05)
    expect(scaleAt(durationMs - 2900)).toEqual(scaleAt(durationMs))
    expect(Math.max(...scaleAt(durationMs))).toBeCloseTo(1, 5)
  })

  it('draws the base route stroke 3x as wide as the colored one', () => {
    const renderer = template().createRenderer(data, options())
    const { ctx, calls } = createRecordingContext()
    renderer.drawFrame(ctx, 5000)
    const widths = calls.filter(call => call[0] === 'set' && call[1] === 'lineWidth').map(call => call[2] as number)
    expect(widths).toHaveLength(2)
    expect(widths[0]).toBe(widths[1] * 3)
  })
})

describe('getAvailableVideoTemplates', () => {
  it('requires a track of at least two points', () => {
    expect(getAvailableVideoTemplates(data)).toEqual(['routeReveal', 'routeRevealIcons', 'routeOnly', 'flyover', 'flyoverStats', 'flyoverElevation', 'flyoverHud', 'flyoverPulse', 'flyoverBroadcast'])
    expect(getAvailableVideoTemplates({
      ...data,
      trackPoints: data.trackPoints.slice(0, 1) 
    })).toEqual([])
    expect(getAvailableVideoTemplates(null)).toEqual([])
  })
})
