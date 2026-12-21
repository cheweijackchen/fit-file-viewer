import { VIDEO_TEMPLATES } from './index'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ShareRenderData } from '../../shareImage/types'
import type { ShareVideoOptions } from '../types'
import { STAT_ICON_PATHS } from './statIcons'

class FakePath2D {
  constructor(public d?: string) {}
}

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
    background: { kind: 'light' },
    statKeys: ['distance', 'ascent', 'duration'],
    durationMs: 10000,
    ...overrides,
  }
}

/** Records calls and property assignments; `strokeStyle` at each stroke(path) call is captured. */
function createRecordingContext() {
  const calls: unknown[][] = []
  const target: Record<string, unknown> = {}
  const pathStrokes: { path: unknown; strokeStyle: unknown; }[] = []
  const texts: string[] = []
  const ctx = new Proxy(target, {
    get(_, prop: string) {
      if (prop === 'measureText') {
        return (text: string) => ({ width: text.length * 10 })
      }
      if (prop === 'stroke') {
        return (path?: unknown) => {
          calls.push([prop, path])
          if (path instanceof FakePath2D) {
            pathStrokes.push({
              path,
              strokeStyle: target.strokeStyle 
            })
          }
        }
      }
      if (prop === 'fillText') {
        return (text: string, ...rest: unknown[]) => {
          texts.push(text)
          calls.push([prop, text, ...rest])
        }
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
    pathStrokes,
    texts,
  }
}

describe('routeRevealIcons', () => {
  const template = VIDEO_TEMPLATES.routeRevealIcons

  beforeEach(() => {
    vi.stubGlobal('Path2D', FakePath2D)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shares size, fps, duration range and requirements with routeReveal', () => {
    const base = VIDEO_TEMPLATES.routeReveal
    expect(template.size).toEqual(base.size)
    expect(template.fps).toBe(base.fps)
    expect(template.duration).toEqual(base.duration)
    expect(template.requirements).toEqual(base.requirements)
  })

  it.each([
    ['1 stat', ['distance']],
    ['4 stats', ['distance', 'duration', 'ascent', 'avgHeartRate']],
  ] as const)('draws %s at several times without throwing', (_, statKeys) => {
    const renderer = template.createRenderer(data, options({ statKeys: [...statKeys] }))
    for (const t of [0, 400, 3000, 6600, 7000, 10000, 99999]) {
      const { ctx, calls } = createRecordingContext()
      expect(() => renderer.drawFrame(ctx, t)).not.toThrow()
      expect(calls.length).toBeGreaterThan(0)
    }
  })

  it('is deterministic', () => {
    const renderer = template.createRenderer(data, options())
    const record = (t: number) => {
      const { calls } = (() => {
        const rec = createRecordingContext()
        renderer.drawFrame(rec.ctx, t)
        return rec
      })()
      return JSON.stringify(calls)
    }
    const a = record(3000)
    record(9000)
    expect(record(3000)).toBe(a)
  })

  it.each([1, 3, 4])('draws one icon per stat, stroked in the track colour (%i stats)', (count) => {
    const statKeys = (['distance', 'duration', 'ascent', 'avgHeartRate'] as const).slice(0, count)
    const renderer = template.createRenderer(data, options({ statKeys: [...statKeys] }))
    const { ctx, pathStrokes } = createRecordingContext()
    renderer.drawFrame(ctx, 10000)
    const expectedStrokes = statKeys.reduce((sum, key) => sum + STAT_ICON_PATHS[key].length, 0)
    expect(pathStrokes).toHaveLength(expectedStrokes)
    expect(pathStrokes.every(s => s.strokeStyle === 'gold')).toBe(true)
  })

  it('draws uppercase labels and values for each stat', () => {
    const renderer = template.createRenderer(data, options())
    const { ctx, texts } = createRecordingContext()
    renderer.drawFrame(ctx, 10000)
    expect(texts).toEqual(expect.arrayContaining(['DISTANCE', 'ASCENT', 'TIME']))
  })

  it('draws nothing for stats when there are none', () => {
    const renderer = template.createRenderer(data, options({ statKeys: [] }))
    const { ctx, pathStrokes } = createRecordingContext()
    expect(() => renderer.drawFrame(ctx, 10000)).not.toThrow()
    expect(pathStrokes).toHaveLength(0)
  })
})
