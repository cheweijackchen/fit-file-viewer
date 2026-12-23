import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createFlyoverBroadcastOverlay } from './broadcastOverlay'
import { MAP_VERTICAL_FOV_RAD } from './constants'
import { createElevationRibbonOverlay } from './elevationRibbonOverlay'
import { createFlyoverCamera } from './flyoverCamera'
import type { FlyoverOverlayFactory } from './flyoverOverlay'
import { createFlyoverStatsOverlay, measureFlyoverStatsBounds } from './flyoverStatsOverlay'
import {
  bareFraming, broadcastFraming, elevationFraming, type FlyoverFramingRule, hudFraming, pulseFraming, statsFraming,
} from './framing'
import { createFlyoverHudOverlay } from './hudOverlay'
import { type LabelView, projectPoint, type Rect } from './labelLayout'
import { planMapAttribution } from './mapAttribution'
import { toCameraPose } from './mapCamera'
import { createMapLabelLayer } from './mapLabelLayer'
import { makeOverlayTestData, OVERLAY_TEST_OPTIONS } from './overlayTestContext'
import { createDrawLog } from './overlayTestLog'
import { createFlyoverPulseOverlay } from './pulseOverlay'
import type { ShareVideoOptions } from '../types'
import { FRAME_SIZES, VIDEO_ASPECTS, type VideoAspect, type VideoSize } from '../videoSize'

const DURATION_MS = 30_000
const TIMES = [0, 1000, 8000, 15_000, 23_000, 25_000, 29_000, 30_000]
const WIDE_ASPECTS: VideoAspect[] = ['1:1', '16:9']

const LANGUAGES = {
  en: {
    title: 'A very long title for a very long walk across the central mountain range in Taiwan',
    labels: {
      ...OVERLAY_TEST_OPTIONS.labels,
      avgHeartRate: 'Average heart rate',
      maxElevation: 'Highest elevation',
    },
  },
  zh: {
    title: '中央山脈南二段七天六夜大縱走從向陽登山口到東埔溫泉的超長路線紀錄',
    labels: {
      distance: '距離',
      ascent: '爬升',
      heartRate: '心率',
      pace: '配速',
      speed: '速度',
      time: '時間',
      avgPace: '平均配速',
      avgSpeed: '平均速度',
      avgHeartRate: '平均心率',
      maxElevation: '最高海拔',
    },
  },
}

interface Case {
  create: () => FlyoverOverlayFactory;
  framing: FlyoverFramingRule;
  extra?: Partial<ShareVideoOptions>;
}

const column = (statsPosition: ShareVideoOptions['statsPosition']): Case => ({
  create: createFlyoverStatsOverlay,
  framing: statsFraming,
  extra: {
    statsArrangement: 'column',
    statsPosition,
  },
})

const CASES: Record<string, Case> = {
  'stats row top': {
    create: createFlyoverStatsOverlay,
    framing: statsFraming,
    extra: { statsPosition: 'top' },
  },
  'stats row bottom': {
    create: createFlyoverStatsOverlay,
    framing: statsFraming,
    extra: { statsPosition: 'bottom' },
  },
  'stats column top left': column('topLeft'),
  'stats column top right': column('topRight'),
  'stats column bottom left': column('bottomLeft'),
  'stats column bottom right': column('bottomRight'),
  'elevation': {
    create: createElevationRibbonOverlay,
    framing: elevationFraming,
  },
  'hud': {
    create: createFlyoverHudOverlay,
    framing: hudFraming,
  },
  'pulse': {
    create: createFlyoverPulseOverlay,
    framing: pulseFraming,
  },
  'broadcast': {
    create: createFlyoverBroadcastOverlay,
    framing: broadcastFraming,
  },
}

function optionsFor(size: VideoSize, language: keyof typeof LANGUAGES, extra: Partial<ShareVideoOptions> = {}): ShareVideoOptions {
  return {
    ...OVERLAY_TEST_OPTIONS,
    ...LANGUAGES[language],
    // The most stats a layout can be given.
    statKeys: ['distance', 'ascent', 'duration', 'avgHeartRate', 'maxElevation'],
    frameSize: size,
    ...extra,
  }
}

const DATA = makeOverlayTestData({
  timeline: true,
  heartRate: true,
})

function areasOf({ create, extra }: Case, size: VideoSize, language: keyof typeof LANGUAGES, tMs: number): Rect[] {
  const overlay = create()({
    data: DATA,
    options: optionsFor(size, language, extra),
    size,
    durationMs: DURATION_MS,
  })
  return overlay.occupied!(createDrawLog().ctx, tMs)
}

const overlaps = (a: Rect, b: Rect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

beforeAll(() => {
  vi.stubGlobal('Path2D', class {})
})

describe.each(Object.entries(CASES))('%s layout', (_name, layout) => {
  it.each(VIDEO_ASPECTS)('keeps its blocks inside a %s frame and apart from each other and the credits', (aspect) => {
    const size = FRAME_SIZES[aspect]
    const credits = planMapAttribution(size, 2)
    for (const language of ['en', 'zh'] as const) {
      for (const tMs of TIMES) {
        const areas = areasOf(layout, size, language, tMs)
        areas.forEach((area, i) => {
          expect(area.left, `${language} ${tMs} #${i}`).toBeGreaterThanOrEqual(0)
          expect(area.top, `${language} ${tMs} #${i}`).toBeGreaterThanOrEqual(0)
          expect(area.right, `${language} ${tMs} #${i}`).toBeLessThanOrEqual(size.width)
          expect(area.bottom, `${language} ${tMs} #${i}`).toBeLessThanOrEqual(credits.top)
          areas.slice(i + 1).forEach((other, j) => expect(overlaps(area, other), `${language} ${tMs}: #${i} on #${i + 1 + j}`).toBe(false))
        })
      }
    }
  })
})

describe('stats offset bounds', () => {
  it.each(VIDEO_ASPECTS)('let the block reach the edges of a %s frame and no further', (aspect) => {
    const size = FRAME_SIZES[aspect]
    const base = optionsFor(size, 'en', { statsPosition: 'bottom' })
    const bounds = measureFlyoverStatsBounds(DATA, base, size, createDrawLog().ctx)
    expect(bounds.y[1]).toBeGreaterThan(0)
    expect(bounds.y[0]).toBeLessThan(0)
    for (const [x, y] of [[bounds.x[0], bounds.y[0]], [bounds.x[1], bounds.y[1]]]) {
      const [title, stats] = areasOf({
        create: createFlyoverStatsOverlay,
        framing: statsFraming,
        extra: {
          statsPosition: 'bottom',
          statsOffset: {
            x,
            y,
          },
        },
      }, size, 'en', 15_000)
      expect(stats.left).toBeGreaterThanOrEqual(0)
      expect(stats.right).toBeLessThanOrEqual(size.width)
      expect(stats.bottom).toBeLessThanOrEqual(size.height)
      expect(overlaps(title, stats)).toBe(false)
    }
  })
})

/** Route shapes: mostly north-south, mostly east-west, and a loop. */
const ROUTES = {
  'north-south': (i: number) => [121 + (Math.sin(i / 3) * 0.002), 24 + (i * 0.001)],
  'east-west': (i: number) => [121 + (i * 0.001), 24 + (Math.sin(i / 3) * 0.002)],
  'loop': (i: number) => [121 + (Math.sin((i / 40) * 2 * Math.PI) * 0.01), 24 + (Math.cos((i / 40) * 2 * Math.PI) * 0.01)],
}

function cameraFor(size: VideoSize, framing: FlyoverFramingRule, options: ShareVideoOptions, shape: keyof typeof ROUTES) {
  const points = Array.from({ length: 41 }, (_, i) => {
    const [lng, lat] = ROUTES[shape](i)
    return {
      lng,
      lat,
      altitudeM: 0,
    }
  })
  const camera = createFlyoverCamera(points, {
    durationMs: DURATION_MS,
    aspect: size.width / size.height,
    terrainExaggeration: 0,
    ...framing(size, options),
  })
  const screen = (tMs: number) => {
    const frame = camera.frameAt(tMs)
    const view: Pick<LabelView, 'pose' | 'focal' | 'center'> = {
      pose: toCameraPose(frame.camera, 0),
      focal: size.height / 2 / Math.tan(MAP_VERTICAL_FOV_RAD / 2),
      center: {
        x: size.width / 2,
        y: size.height / 2,
      },
    }
    const onScreen = (distanceM: number) => {
      const at = camera.route.pointAt(distanceM)
      return projectPoint(view, at.lng, at.lat, 0)!
    }
    return {
      marker: onScreen(frame.progress * camera.totalM),
      route: Array.from({ length: 101 }, (_, i) => onScreen((i / 100) * camera.totalM)),
    }
  }
  return {
    camera,
    screen,
  }
}

const within = ({ x, y }: { x: number; y: number; }, area: Rect) => x > area.left && x < area.right && y > area.top && y < area.bottom

describe('camera framing', () => {
  const RULES = [bareFraming, statsFraming, elevationFraming, hudFraming, pulseFraming, broadcastFraming]

  it('leaves the 9:16 camera as it was', () => {
    const size = FRAME_SIZES['9:16']
    for (const rule of RULES) {
      expect(rule(size, optionsFor(size, 'en'))).toEqual({})
    }
  })

  describe.each(Object.keys(ROUTES) as (keyof typeof ROUTES)[])('%s route', (shape) => {
    it.each(Object.entries(CASES).flatMap(([name, layout]) => WIDE_ASPECTS.map(aspect => [name, aspect, layout] as const)))(
      'ends with the whole route clear of the %s overlay in %s',
      (_name, aspect, layout) => {
        const size = FRAME_SIZES[aspect]
        const { camera, screen } = cameraFor(size, layout.framing, optionsFor(size, 'en', layout.extra), shape)
        const areas = areasOf(layout, size, 'en', DURATION_MS)
        const { route } = screen(camera.durationMs)
        for (const point of route) {
          expect(point.x).toBeGreaterThan(0)
          expect(point.x).toBeLessThan(size.width)
          expect(point.y).toBeGreaterThan(0)
          expect(point.y).toBeLessThan(size.height)
          expect(areas.some(area => within(point, area)), `${point.x.toFixed()},${point.y.toFixed()}`).toBe(false)
        }
      },
    )

    it.each(VIDEO_ASPECTS)('keeps the moving point where the %s overlay leaves room while following', (aspect) => {
      const size = FRAME_SIZES[aspect]
      for (const [name, layout] of Object.entries(CASES)) {
        const { screen } = cameraFor(size, layout.framing, optionsFor(size, 'en', layout.extra), shape)
        const { marker } = screen(15_000)
        const share = layout.framing(size, optionsFor(size, 'en', layout.extra)).markerScreenY ?? 0.65
        expect(marker.x, name).toBeCloseTo(size.width / 2, -1)
        expect(marker.y / size.height, name).toBeCloseTo(share, 2)
        // The HUD draws its own frame around the point.
        const areas = areasOf(layout, size, 'en', 15_000).filter(area => name !== 'hud' || !within(marker, area))
        expect(areas.filter(area => within(marker, area)), name).toEqual([])
      }
    })
  })
})

describe('camera framing over a climb', () => {
  it.each(WIDE_ASPECTS)('keeps a steep route in the safe area of a %s frame at the start', (aspect) => {
    const size = FRAME_SIZES[aspect]
    const points = Array.from({ length: 41 }, (_, i) => ({
      lng: 121 + (Math.sin(i / 3) * 0.001),
      lat: 24 + (i * 0.0003),
      altitudeM: 3000 + (i * 12),
    }))
    const { safeArea } = bareFraming(size, optionsFor(size, 'en'))
    const camera = createFlyoverCamera(points, {
      durationMs: DURATION_MS,
      aspect: size.width / size.height,
      terrainExaggeration: 1.5,
      safeArea,
    })
    const view = {
      pose: toCameraPose(camera.frameAt(0).camera, camera.frameAt(0).camera.target.altM),
      focal: size.height / 2 / Math.tan(MAP_VERTICAL_FOV_RAD / 2),
      center: {
        x: size.width / 2,
        y: size.height / 2,
      },
    }
    for (const point of points) {
      const at = projectPoint(view, point.lng, point.lat, point.altitudeM * 1.5)!
      expect(at.x / size.width).toBeGreaterThan(safeArea!.left)
      expect(at.x / size.width).toBeLessThan(1 - safeArea!.right)
      expect(at.y / size.height).toBeGreaterThan(safeArea!.top)
      expect(at.y / size.height).toBeLessThan(1 - safeArea!.bottom)
    }
  })
})

describe('map labels and the overlay', () => {
  it.each(VIDEO_ASPECTS)('keep out of the areas the overlay covers in a %s frame', (aspect) => {
    const size = FRAME_SIZES[aspect]
    const options = optionsFor(size, 'en')
    const { camera } = cameraFor(size, bareFraming, options, 'north-south')
    const textsAt = (occupied: Rect[]) => {
      const layer = createMapLabelLayer({
        labels: [{
          kind: 'peak',
          lng: camera.route.center.lng,
          lat: camera.route.center.lat,
          name: 'Peak',
          elevationM: null,
          priority: 1,
        }],
        camera,
        terrain: null,
        exaggeration: 0,
        options,
        size,
        occupied: () => occupied,
      })
      const { ctx, log } = createDrawLog()
      layer.draw(ctx, camera.durationMs)
      return log.filter(line => line.startsWith('fillText'))
    }

    expect(textsAt([])).toHaveLength(1)
    expect(textsAt([{
      left: 0,
      top: 0,
      right: size.width,
      bottom: size.height,
    }])).toHaveLength(0)
  })
})
