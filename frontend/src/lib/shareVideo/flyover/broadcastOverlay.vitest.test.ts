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
