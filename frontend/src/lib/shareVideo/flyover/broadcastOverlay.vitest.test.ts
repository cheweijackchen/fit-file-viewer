import { describe, expect, it, vi } from 'vitest'
import { createFlyoverBroadcastOverlay } from './broadcastOverlay'
import type { ShareRenderData } from '../../shareImage/types'
import type { ShareVideoOptions, VideoContext2D } from '../types'

function createContext() {
  const texts: string[] = []
  const handler: ProxyHandler<object> = {
    get(target, prop: string) {
      if (prop === 'measureText') {
        return (text: string) => ({ width: text.length * 8 })
      }
      if (prop === 'fillText') {
        return (text: string) => texts.push(text)
      }
      if (prop === 'createLinearGradient') {
        return () => ({ addColorStop: vi.fn() })
      }
      if (prop === 'canvas') {
        return { width: 1080 }
      }
      return (target as Record<string, unknown>)[prop] ?? vi.fn()
    },
    set(target, prop: string, value) {
      (target as Record<string, unknown>)[prop] = value
      return true
    },
  }
  return {
    ctx: new Proxy({}, handler) as unknown as VideoContext2D,
    texts,
  }
}

const data = {
  stats: {
    distanceKm: 4,
    ascentM: 90,
    durationSec: 2400,
    maxElevationM: 1080,
    avgHeartRate: 95,
    avgPaceSecPerKm: 600,
    avgSpeedKmh: 6,
    activityName: 'Hike',
  },
  trackPoints: Array.from({ length: 20 }, (_, i) => ({
    lat: 24 + (i * 0.001),
    lng: 121 + (i * 0.0005) 
  })),
} as unknown as ShareRenderData

const options = {
  trackColor: '#fcc419',
  textColor: '#ffffff',
  markerColor: '#ffffff',
  overlayTextColor: '#ffffff',
  backgroundColors: {
    light: '#ffffff',
    dark: '#1f1f1f' 
  },
  fonts: {
    text: 'sans-serif',
    numeric: 'monospace' 
  },
  labels: {
    distance: 'Distance',
    ascent: 'Ascent',
    heartRate: 'HR',
    pace: 'Pace',
    speed: 'Speed',
    time: 'Time',
    maxElevation: 'Max' 
  },
  title: 'Long walk',
  statKeys: ['distance', 'ascent'],
  durationMs: 20000,
} as unknown as ShareVideoOptions

describe('flyover broadcast overlay', () => {
  it('draws the title, labels, values and the elapsed time at the end of the route', () => {
    const { ctx, texts } = createContext()
    createFlyoverBroadcastOverlay()({
      data,
      options,
      size: {
        width: 1080,
        height: 1920 
      },
      durationMs: 20000 
    })
      .draw(ctx, 20000, {
        progress: 1,
        bearingDeg: 0,
        markerAlpha: 1,
      })
    expect(texts).toContain('Long walk')
    expect(texts).toContain('0:40:00')
    expect(texts.join(' ')).toContain('Distance')
    expect(texts).toContain('100%')
  })

  it('draws without a title or stats', () => {
    const { ctx, texts } = createContext()
    createFlyoverBroadcastOverlay()({
      data,
      options: {
        ...options,
        title: null,
        statKeys: [] 
      },
      size: {
        width: 1080,
        height: 1920 
      },
      durationMs: 20000,
    }).draw(ctx, 5000, {
      progress: 0.3,
      bearingDeg: 0,
      markerAlpha: 1,
    })
    expect(texts).toContain('30%')
    expect(texts).not.toContain('Long walk')
  })
})

interface Op {
  name: string;
  args: unknown[];
  strokeStyle?: unknown;
  lineWidth?: unknown;
  shadowBlur?: unknown;
}

/** Records every drawing call with the style that was set at that moment. */
function createOpContext(canvasWidth: number) {
  const ops: Op[] = []
  const state: Record<string, unknown> = {
    canvas: { width: canvasWidth },
    globalAlpha: 1,
  }
  const ctx = new Proxy(state, {
    get(target, prop: string) {
      if (prop === 'measureText') {
        return (text: string) => ({ width: text.length * 8 })
      }
      if (prop === 'createLinearGradient') {
        return () => ({ addColorStop: vi.fn() })
      }
      if (prop in target) {
        return target[prop]
      }
      return (...args: unknown[]) => {
        ops.push({
          name: prop,
          args,
          strokeStyle: target.strokeStyle,
          lineWidth: target.lineWidth,
          shadowBlur: target.shadowBlur,
        })
      }
    },
    set(target, prop: string, value) {
      target[prop] = value
      return true
    },
  }) as unknown as VideoContext2D
  return {
    ctx,
    ops 
  }
}

describe('flyover broadcast overlay minimap', () => {
  // 2000-point zigzag: the thinned minimap line used to be cut by its own 2D length, far from the dot.
  const zigzag = {
    ...data,
    trackPoints: Array.from({ length: 2000 }, (_, i) => ({
      lat: 24 + (i * 0.00002) + (i % 2 === 0 ? 0 : 0.0004),
      lng: 121 + (Math.floor(i / 100) * 0.0003) + (i % 2 === 0 ? 0 : 0.0006),
    })),
  } as unknown as ShareRenderData

  it('ends the walked line exactly under the position dot', () => {
    for (const progress of [0.2, 0.5, 0.83]) {
      const { ctx, ops } = createOpContext(1080)
      createFlyoverBroadcastOverlay()({
        data: zigzag,
        options,
        size: {
          width: 1080,
          height: 1920 
        },
        durationMs: 20000 
      }).draw(ctx, 10000, {
        progress,
        bearingDeg: 0,
        markerAlpha: 1,
      })
      const walkedStroke = ops.findIndex(op => op.name === 'stroke' && op.lineWidth === 3 && op.strokeStyle === options.trackColor)
      expect(walkedStroke).toBeGreaterThan(0)
      let lastLine: unknown[] | undefined
      for (let i = walkedStroke - 1; i >= 0 && ops[i].name !== 'beginPath'; i--) {
        if (ops[i].name === 'lineTo' && !lastLine) {
          lastLine = ops[i].args
        }
      }
      const dot = ops.slice(walkedStroke).find(op => op.name === 'arc' && op.args[2] === 5.5)
      expect(lastLine).toBeDefined()
      expect(dot).toBeDefined()
      expect(lastLine?.[0]).toBeCloseTo(dot?.args[0] as number, 6)
      expect(lastLine?.[1]).toBeCloseTo(dot?.args[1] as number, 6)
    }
  })
})

describe('flyover broadcast overlay shadow', () => {
  function shadowBlurOn(canvasWidth: number): number {
    const { ctx, ops } = createOpContext(canvasWidth)
    createFlyoverBroadcastOverlay()({
      data,
      options,
      size: {
        width: 1080,
        height: 1920 
      },
      durationMs: 20000 
    }).draw(ctx, 20000, {
      progress: 1,
      bearingDeg: 0,
      markerAlpha: 1,
    })
    const fill = ops.find(op => op.name === 'fillRect' && (op.shadowBlur as number) > 0)
    return fill?.shadowBlur as number
  }

  it('scales the shadow blur with the canvas / video width ratio', () => {
    const exported = shadowBlurOn(1080)
    expect(exported).toBeGreaterThan(0)
    expect(shadowBlurOn(360)).toBeCloseTo(exported / 3, 6)
  })
})
