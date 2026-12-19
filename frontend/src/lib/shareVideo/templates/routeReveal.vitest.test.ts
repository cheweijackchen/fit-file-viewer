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
      mono: 'monospace' 
    },
    labels: {
      distance: 'Distance',
      ascent: 'Ascent',
      time: 'Time',
      avgPace: 'Pace',
      avgSpeed: 'Speed',
      avgHeartRate: 'HR',
      maxElevation: 'Max',
    },
    title: 'Title',
    background: { kind: 'dark' },
    statKeys: ['distance', 'ascent', 'duration'],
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

  it('declares 1080x1920 @30fps for 10s', () => {
    expect(template.size).toEqual({
      width: 1080,
      height: 1920 
    })
    expect(template.fps).toBe(30)
    expect(template.durationMs).toBe(10000)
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

describe('getAvailableVideoTemplates', () => {
  it('requires a track of at least two points', () => {
    expect(getAvailableVideoTemplates(data)).toEqual(['routeReveal'])
    expect(getAvailableVideoTemplates({
      ...data,
      trackPoints: data.trackPoints.slice(0, 1) 
    })).toEqual([])
    expect(getAvailableVideoTemplates(null)).toEqual([])
  })
})
