import { vi } from 'vitest'
import type { ShareRenderData, TrackTimelinePoint } from '../../shareImage/types'
import type { ShareVideoOptions, VideoContext2D } from '../types'

export interface RecordedCall {
  name: string;
  args: unknown[];
}

/**
 * A 2D context that records every method call (and keeps plain properties like `fillStyle`), for overlay tests that only
 * check that drawing runs through and what it draws. `measureText` is 8 px per character.
 */
export function createRecordingContext(canvasWidth = 1080) {
  const calls: RecordedCall[] = []
  const fonts: string[] = []
  const state: Record<string, unknown> = {
    canvas: { width: canvasWidth },
    globalAlpha: 1,
  }
  const ctx = new Proxy(state, {
    get(target, prop: string) {
      if (prop === 'measureText') {
        return (text: string) => ({ width: text.length * 8 })
      }
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
        return () => ({ addColorStop: vi.fn() })
      }
      if (prop in target) {
        return target[prop]
      }
      return (...args: unknown[]) => {
        calls.push({
          name: prop,
          args 
        })
      }
    },
    set(target, prop: string, value) {
      if (prop === 'font') {
        fonts.push(String(value))
      }
      target[prop] = value
      return true
    },
  }) as unknown as VideoContext2D
  return {
    ctx,
    calls,
    /** Pixel size of every font that was set. */
    fontSizes: () => fonts.map(font => Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1])),
    texts: () => calls.filter(call => call.name === 'fillText').map(call => String(call.args[0])),
  }
}

export const OVERLAY_TEST_SIZE = {
  width: 1080,
  height: 1920 
}

export const OVERLAY_TEST_OPTIONS = {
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
    avgPace: 'Avg pace',
    avgSpeed: 'Avg speed',
    avgHeartRate: 'Avg HR',
    maxElevation: 'Max',
  },
  title: 'Long walk',
  statKeys: ['distance', 'ascent'],
  durationMs: 30000,
} as unknown as ShareVideoOptions

const POINT_COUNT = 21

interface DataOptions {
  timeline: boolean;
  heartRate: boolean;
  elevation?: boolean;
}

/** A 4 km walk with a mildly noisy altitude; `timeline` adds the per-point series, `heartRate` the readings. */
export function makeOverlayTestData({ timeline, heartRate, elevation = true }: DataOptions): ShareRenderData {
  const points = Array.from({ length: POINT_COUNT }, (_, i) => i)
  const series: TrackTimelinePoint[] = points.map(i => ({
    elapsedSec: i * 120,
    distanceKm: i * 0.2,
    heartRate: heartRate ? 110 + (i * 3) : null,
    altitudeM: 1000 + (i * 15) + (i % 2 === 0 ? 0 : 6),
  }))
  return {
    stats: {
      distanceKm: 4,
      ascentM: 300,
      durationSec: 2400,
      maxElevationM: 1300,
      avgHeartRate: heartRate ? 138 : null,
      avgPaceSecPerKm: 600,
      avgSpeedKmh: 6,
      activityName: 'Hike',
    },
    trackPoints: points.map(i => ({
      lat: 24 + (i * 0.001),
      lng: 121 + (Math.sin(i) * 0.0004),
    })),
    timeline: timeline ? series : undefined,
    elevationSamples: elevation
      ? series.map(p => ({
        distanceKm: p.distanceKm ?? 0,
        elevationM: p.altitudeM ?? 0 
      }))
      : [],
  }
}
