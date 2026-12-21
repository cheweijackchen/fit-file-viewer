import { describe, expect, it } from 'vitest'
import { createFlyoverRenderer } from './flyoverRenderer'
import type { FlyoverStatsLayout } from './flyoverStatsLayout'
import { createFlyoverStatsOverlay } from './flyoverStatsOverlay'
import { createFlyoverStatsState } from './flyoverStatsState'
import { computeFlyoverSegments } from './flyoverTimeline'
import type { ShareRenderData, TrackTimelinePoint } from '../../shareImage/types'
import type { ShareStatKey, ShareVideoOptions, VideoContext2D } from '../types'

const POINTS = 41
const DURATION_MS = 20000
const SIZE = {
  width: 1080,
  height: 1920 
}

const timeline: TrackTimelinePoint[] = Array.from({ length: POINTS }, (_, i) => ({
  elapsedSec: (i * 20) + (i * i),
  distanceKm: i * 0.1,
  heartRate: 90 + i,
  altitudeM: 1000 + (i * 2),
}))

const data: ShareRenderData = {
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
  trackPoints: Array.from({ length: POINTS }, (_, i) => ({
    lat: 24 + (i * 0.001),
    lng: 121 + (Math.sin(i / 4) * 0.01),
  })),
  timeline,
  elevationSamples: [],
}

const ALL_KEYS: ShareStatKey[] = ['distance', 'duration', 'ascent', 'pace', 'avgHeartRate']

function makeOptions(statKeys: ShareStatKey[], title: string | null): ShareVideoOptions {
  return {
    trackColor: 'gold',
    textColor: 'black',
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
      numeric: 'monospace' 
    },
    labels: {
      distance: 'Distance',
      ascent: 'Ascent',
      time: 'Time',
      avgPace: 'Avg pace',
      avgSpeed: 'Avg speed',
      avgHeartRate: 'Avg HR',
      maxElevation: 'Max',
      pace: 'Pace',
      speed: 'Speed',
      heartRate: 'HR',
    },
    title,
    background: { kind: 'dark' },
    statKeys,
    durationMs: DURATION_MS,
  }
}

interface TextCall {
  text: string;
  left: number;
  right: number;
  y: number;
}

/** A canvas stand-in that records every fillText with its horizontal extent (CJK = 1em, others 0.6em wide). */
function createRecordingContext() {
  const state: Record<string, unknown> = {
    font: '10px sans-serif',
    textAlign: 'left',
    globalAlpha: 1,
    canvas: { width: SIZE.width },
  }
  const stack: Record<string, unknown>[] = []
  const texts: TextCall[] = []
  const measure = (text: string) => {
    const fontSize = Number(/(\d+(?:\.\d+)?)px/.exec(state.font as string)?.[1] ?? 10)
    return Array.from(text).reduce((sum, char) => sum + (fontSize * ((char.codePointAt(0) ?? 0) > 255 ? 1 : 0.6)), 0)
  }
  const ctx = new Proxy(state, {
    get(target, prop: string) {
      switch (prop) {
        case 'measureText':
          return (text: string) => ({ width: measure(text) })
        case 'save':
          return () => stack.push({ ...target })
        case 'restore':
          return () => Object.assign(target, stack.pop())
        case 'createLinearGradient':
        case 'createRadialGradient':
          return () => ({ addColorStop: () => undefined })
        case 'fillText':
          return (text: string, x: number, y: number) => {
            const width = measure(text)
            const align = target.textAlign
            const left = align === 'center' ? x - (width / 2) : align === 'right' ? x - width : x
            texts.push({
              text,
              left,
              right: left + width,
              y 
            })
          }
        default:
          return prop in target ? target[prop] : () => undefined
      }
    },
    set(target, prop: string, value) {
      target[prop] = value
      return true
    },
  })
  return {
    ctx: ctx as unknown as VideoContext2D,
    texts,
  }
}

const segments = computeFlyoverSegments(DURATION_MS)

function drawOverlayAt(layout: FlyoverStatsLayout, options: ShareVideoOptions, tMs: number, progress: number) {
  const recording = createRecordingContext()
  createFlyoverStatsOverlay(layout)({
    data,
    options,
    size: SIZE,
    durationMs: DURATION_MS 
  }).draw(recording.ctx, tMs, progress)
  return recording.texts
}

describe('createFlyoverStatsState', () => {
  const options = makeOptions(['distance', 'pace', 'avgHeartRate'], null)
  const state = createFlyoverStatsState(data, options, DURATION_MS)
  const values = (tMs: number, progress: number) => state.layersAt(tMs, progress).map(layers => layers.map(layer => layer.item.value))

  it('shows the start state before the intro ends', () => {
    expect(values(0, 0)).toEqual([['0.00'], ['--'], ['--']])
  })

  it('counts the distance up monotonically while the camera follows the point', () => {
    const distances: number[] = []
    for (let i = 0; i <= 20; i++) {
      const progress = i / 20
      const t = segments.introEnd + (progress * (segments.travelEnd - segments.introEnd) * 0.999)
      distances.push(Number(values(t, progress)[0][0]))
    }
    expect(distances[0]).toBeGreaterThanOrEqual(0)
    expect(distances[10]).toBeGreaterThan(0)
    expect(distances.at(-1)).toBeLessThanOrEqual(4)
    distances.forEach((d, i) => i > 0 && expect(d).toBeGreaterThanOrEqual(distances[i - 1]))
    expect(distances.at(-1)).toBeGreaterThan(distances[0])
  })

  it('settles on the totals and the averages after the outro', () => {
    const layers = state.layersAt(DURATION_MS, 1)
    expect(layers.map(l => l.map(layer => layer.item.value))).toEqual([['4.00'], ['10:00'], ['95']])
    expect(layers.map(l => l[0].item.label)).toEqual(['Distance', 'Avg pace', 'Avg HR'])
    expect(layers.flat().every(layer => layer.alpha === 1 && !layer.fixedDigits)).toBe(true)
  })
})

describe.each(['top', 'bottom', 'side'] as const)('flyover stats overlay (%s)', (layout) => {
  const titles = [
    'A very long activity title: Taiwan Hundred Peaks traverse, Xue Mountain main peak via Wuling Farm and back again',
    '雪山主峰與東峰經七卡山莊與三六九山莊的三天兩夜縱走加上翠池來回行程紀錄與心得分享',
    null,
  ]
  const times = [0, segments.introEnd, (segments.introEnd + segments.travelEnd) / 2, segments.travelEnd, segments.outroEnd, DURATION_MS]

  it.each([1, 5])('keeps every text inside the frame with %i stats', (count) => {
    for (const title of titles) {
      const options = makeOptions(ALL_KEYS.slice(0, count), title)
      for (const t of times) {
        const texts = drawOverlayAt(layout, options, t, Math.min(1, t / DURATION_MS))
        expect(texts.length).toBeGreaterThan(0)
        for (const text of texts) {
          expect(text.left, text.text).toBeGreaterThanOrEqual(0)
          expect(text.right, text.text).toBeLessThanOrEqual(SIZE.width)
          expect(text.y, text.text).toBeGreaterThan(0)
          expect(text.y, text.text).toBeLessThanOrEqual(SIZE.height)
        }
      }
    }
  })

  it('draws no title when it is off, and no text without a title or stats', () => {
    expect(drawOverlayAt(layout, makeOptions(['distance'], 'My hike'), 0, 0).map(t => t.text)).toContain('My hike')
    expect(drawOverlayAt(layout, makeOptions(['distance'], null), 0, 0).map(t => t.text)).not.toContain('My hike')
    expect(drawOverlayAt(layout, makeOptions([], null), 0, 0)).toEqual([])
  })

  it('does not move a value horizontally while its digits change', () => {
    const options = makeOptions(['distance'], null)
    const rights = [0, 0.3, 0.9].map((progress) => {
      const texts = drawOverlayAt(layout, options, segments.introEnd + (progress * 8000), progress)
      return texts.find(t => /^\d+\.\d\d$/.test(t.text))?.right
    })
    expect(new Set(rights).size).toBe(1)
  })
})

describe('createFlyoverRenderer overlay', () => {
  const options = makeOptions(['distance'], 'My hike')
  const thumbnailTexts = (withOverlay: boolean) => {
    const recording = createRecordingContext()
    createFlyoverRenderer({
      data,
      options,
      size: SIZE,
      createOverlay: withOverlay ? createFlyoverStatsOverlay('top') : undefined 
    }).drawThumbnail?.(recording.ctx)
    return recording.texts.map(t => t.text)
  }

  it('draws no text for the plain flyover', () => {
    expect(thumbnailTexts(false)).toEqual([])
  })

  it('shows the title and the final stats on the thumbnail of a stats flyover', () => {
    expect(thumbnailTexts(true)).toEqual(expect.arrayContaining(['My hike', '4.00']))
  })
})
