import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { drawsStatLabels } from './labelledTemplates'
import { FIT_SHARE_ENGLISH_LABELS } from './shareLabels'
import { renderShareImage } from '../shareImage/renderers'
import { SHARE_TEMPLATE_IDS, type ShareLabels, type ShareRenderData } from '../shareImage/types'
import { VIDEO_TEMPLATES } from '../shareVideo/templates'
import { SHARE_VIDEO_TEMPLATE_IDS, type VideoContext2D } from '../shareVideo/types'

const MARK = '§'
/** Units (also after a number) and the credits of the map images. */
const UNITS = /(^|[\d\s·/])(km|m|bpm|km\/h|\/km)$|Esri|Mapzen/
const LABELS = Object.fromEntries(Object.keys(FIT_SHARE_ENGLISH_LABELS).map(key => [key, MARK])) as unknown as ShareLabels
const FONTS = {
  text: 'sans-serif',
  numeric: 'sans-serif',
}

const POINTS = Array.from({ length: 60 }, (_, i) => ({
  lat: 24 + (i * 0.0005),
  lng: 121 + (Math.sin(i / 9) * 0.01),
}))
const DATA: ShareRenderData = {
  stats: {
    distanceKm: 12.3,
    ascentM: 800,
    durationSec: 14000,
    maxElevationM: 2100,
    avgHeartRate: 140,
    avgPaceSecPerKm: 1138,
    avgSpeedKmh: 3.2,
    activityName: 'Hike',
  },
  trackPoints: POINTS,
  timeline: POINTS.map((_, i) => ({
    elapsedSec: i * 237,
    distanceKm: i * 0.208,
    heartRate: 130 + (i % 20),
    altitudeM: 1300 + (i * 13),
  })),
  elevationSamples: POINTS.map((_, i) => ({
    distanceKm: i * 0.208,
    elevationM: 1300 + (i * 13),
  })),
}

/** A context that only remembers the text drawn on it. */
function createTextRecorder(width: number, height: number) {
  const texts: string[] = []
  const target: Record<string, unknown> = {
    canvas: {
      width,
      height,
    },
    fillText: (text: string) => texts.push(text),
    measureText: (text: string) => ({
      width: text.length * 10,
      actualBoundingBoxAscent: 10,
      actualBoundingBoxDescent: 2,
    }),
    getTransform: () => ({
      a: 1,
      d: 1,
    }),
  }
  const gradient = { addColorStop: () => undefined }
  const ctx = new Proxy(target, {
    get: (object, key: string) => object[key] ?? (key.startsWith('create') ? () => gradient : () => undefined),
  })
  return {
    ctx,
    hasLabel: () => texts.some(text => text.includes(MARK)),
    /** Words that come from neither the labels nor the units. */
    ownWords: () => texts.filter(text => /[A-Za-z]{2,}/.test(text) && !UNITS.test(text)),
  }
}

describe('drawsStatLabels', () => {
  beforeEach(() => {
    // jsdom has none; the icons only need it to exist.
    vi.stubGlobal('Path2D', class {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it.each(SHARE_TEMPLATE_IDS)('matches what the image template %s draws', (id) => {
    const { ctx, hasLabel, ownWords } = createTextRecorder(1080, 1920)
    const canvas = document.createElement('canvas')
    canvas.getContext = vi.fn(() => ctx) as unknown as typeof canvas.getContext
    renderShareImage(canvas, id, DATA, {
      trackColor: 'yellow',
      textColor: 'white',
      shadowColor: 'black',
      fonts: FONTS,
      labels: LABELS,
      title: null,
    })
    expect(hasLabel()).toBe(drawsStatLabels(id))
    expect(ownWords()).toEqual([])
  })

  it.each(SHARE_VIDEO_TEMPLATE_IDS)('matches what the video template %s draws', (id) => {
    const { ctx, hasLabel, ownWords } = createTextRecorder(1080, 1920)
    const template = VIDEO_TEMPLATES[id]
    const renderer = template.createRenderer(DATA, {
      trackColor: 'yellow',
      textColor: 'white',
      markerColor: 'white',
      overlayTextColor: 'white',
      baseRouteColors: {
        light: 'gray',
        dark: 'gray',
        image: 'gray',
      },
      backgroundColors: {
        light: 'white',
        dark: 'black',
      },
      fonts: FONTS,
      labels: LABELS,
      title: null,
      background: { kind: 'dark' },
      statKeys: ['distance', 'ascent', 'duration'],
      durationMs: template.duration.defaultMs,
    })
    const context = ctx as unknown as VideoContext2D
    // The finished picture, which needs no map.
    if (renderer.drawThumbnail) {
      renderer.drawThumbnail(context)
    } else {
      renderer.drawFrame(context, renderer.durationMs)
    }
    expect(hasLabel()).toBe(drawsStatLabels(id))
    expect(ownWords()).toEqual([])
  })
})
