import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { KeyedStatItem, RouteAnimationConfig } from './routeAnimation'
import { MIN_VERTICAL_MARGIN, planRouteLayout, ROUTE_VIDEO_HEIGHT } from './routeAnimation'
import { createStatsBlock as createPlainBlock } from './routeReveal'
import { createStatsBlock as createIconsBlock } from './routeRevealIcons'
import type { ShareRenderData } from '../../shareImage/types'
import type { ShareVideoOptions } from '../types'

function track(lngSpan: number, latSpan: number): ShareRenderData['trackPoints'] {
  return Array.from({ length: 20 }, (_, i) => ({
    lat: 24 + ((i / 19) * latSpan),
    lng: 121 + (((Math.sin(i) * 0.1) + (i / 19)) * lngSpan),
  }))
}

const data = (trackPoints: ShareRenderData['trackPoints']): ShareRenderData => ({
  stats: {
    distanceKm: 1,
    ascentM: 1,
    durationSec: 1,
    maxElevationM: 1,
    avgHeartRate: 1,
    avgPaceSecPerKm: 1,
    avgSpeedKmh: 1,
    activityName: 'x',
  },
  trackPoints,
  elevationSamples: [],
})

const keys = ['distance', 'ascent', 'duration', 'pace', 'speed'] as const

function stats(n: number): KeyedStatItem[] {
  return keys.slice(0, n).map(key => ({
    key,
    item: {
      label: key,
      value: '12.3',
      unit: 'km' 
    } 
  }))
}

const options = (title: string | null) => ({
  trackColor: 'gold',
  textColor: 'white',
  markerColor: 'white',
  overlayTextColor: 'white',
  fonts: {
    text: 'sans-serif',
    numeric: 'monospace' 
  },
  title,
} as unknown as ShareVideoOptions)

describe('route video vertical layout', () => {
  beforeAll(() => {
    vi.stubGlobal('Path2D', class {})
  })

  const tracks = {
    tall: track(0.01, 0.1),
    wide: track(0.2, 0.005) 
  }
  const factories = {
    plain: createPlainBlock,
    icons: createIconsBlock 
  }

  for (const [trackName, points] of Object.entries(tracks)) {
    for (const [factoryName, factory] of Object.entries(factories)) {
      for (const n of [1, 4, 5]) {
        for (const title of [null, 'My hike']) {
          it(`centres ${trackName} / ${factoryName} / ${n} stats / title=${title !== null}`, () => {
            const opts = options(title)
            const block = factory(stats(n), opts)
            const config: RouteAnimationConfig = { createStatsBlock: factory }
            const layout = planRouteLayout(data(points), opts, config, block.height)
            expect(Math.abs(layout.top - (ROUTE_VIDEO_HEIGHT - layout.bottom))).toBeLessThan(2)
            expect(layout.top).toBeGreaterThanOrEqual(MIN_VERTICAL_MARGIN)
            expect(layout.peakTop).toBeGreaterThanOrEqual(MIN_VERTICAL_MARGIN - 1)
            expect(ROUTE_VIDEO_HEIGHT - layout.peakBottom).toBeGreaterThanOrEqual(MIN_VERTICAL_MARGIN - 1)
          })
        }
      }
    }
  }
})
