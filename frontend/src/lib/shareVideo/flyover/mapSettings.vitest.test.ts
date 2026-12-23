import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadElevationSampler } from './demSampler'
import { BASE_PREFIX, toBaseStyle } from './flyoverBaseMap'
import { createFlyoverCamera } from './flyoverCamera'
import { buildStyle, createFlyoverMap, type FlyoverMapHandle } from './flyoverMap'
import { createFlyoverRenderer } from './flyoverRenderer'
import { makeOverlayTestData, OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE } from './overlayTestContext'
import type { ShareVideoOptions } from '../types'

vi.mock('./flyoverMap', async importOriginal => ({
  ...await importOriginal<object>(),
  createFlyoverMap: vi.fn(),
}))
vi.mock('./demSampler', () => ({ loadElevationSampler: vi.fn() }))

const points = Array.from({ length: 30 }, (_, i) => ({
  lat: 24 + (i * 0.001),
  lng: 121,
  altitudeM: 1000 + (i * 20),
}))
const cameraParams = {
  durationMs: 30_000,
  aspect: 9 / 16,
}

describe('toBaseStyle', () => {
  it('prefixes sources and layers so they cannot clash with the flyover', () => {
    const style = toBaseStyle({
      version: 8,
      sources: {
        omt: {
          type: 'vector',
          url: 'u',
        },
      },
      layers: [
        {
          id: 'bg',
          type: 'background',
        },
        {
          id: 'road',
          type: 'line',
          source: 'omt',
          'source-layer': 'r',
        },
      ],
    })
    expect(Object.keys(style.sources)).toEqual([`${BASE_PREFIX}omt`])
    expect(style.layers.map(l => l.id)).toEqual([`${BASE_PREFIX}bg`, `${BASE_PREFIX}road`])
    expect(style.layers[1]).toMatchObject({ source: `${BASE_PREFIX}omt` })
  })
})

describe('buildStyle basemap and terrain', () => {
  const params = {
    route: [[121, 24], [121.1, 24.1]] as [number, number][],
    colors: {
      track: 't',
      base: 'b',
    },
  }

  it('is unchanged without the new parameters', () => {
    const style = buildStyle(params)
    expect(style.terrain).toEqual({
      source: 'flyover-terrain',
      exaggeration: 1.5,
    })
    expect(style.layers.map(l => l.id)).toEqual(['flyover-satellite', 'flyover-route-base', 'flyover-route-progress'])
    expect(style.glyphs).toBeUndefined()
    expect(style.layers[0].layout).toBeUndefined()
  })

  it('shades the standard map below its roads, only while the terrain is on', () => {
    const baseStyle = toBaseStyle({
      version: 8,
      sources: {},
      layers: ['land', 'road_minor', 'label'].map(id => ({
        id,
        type: 'background' as const,
      })),
    })
    const layersAt = (terrainExaggeration: number) => buildStyle({
      ...params,
      baseStyle,
      terrainExaggeration,
    }).layers
    expect(layersAt(1.5).slice(0, 4).map(l => l.id)).toEqual([
      `${BASE_PREFIX}land`, 'flyover-hillshade', `${BASE_PREFIX}road_minor`, `${BASE_PREFIX}label`,
    ])
    const shading = (exaggeration: number) => layersAt(exaggeration).find(l => l.id === 'flyover-hillshade')
    expect(shading(1.5)?.layout?.visibility).toBeUndefined()
    expect(shading(0)?.layout?.visibility).toBe('none')
  })

  it('takes the exaggeration, and has no terrain at 0', () => {
    expect(buildStyle({
      ...params,
      terrainExaggeration: 3,
    }).terrain?.exaggeration).toBe(3)
    expect(buildStyle({
      ...params,
      terrainExaggeration: 0,
    }).terrain).toBeUndefined()
  })

  it('lays the standard map under the hidden satellite imagery and the route', () => {
    const style = buildStyle({
      ...params,
      baseStyle: {
        sources: {},
        layers: [{
          id: 'flyover-base-bg',
          type: 'background',
        }],
        glyphs: 'g',
      },
    })
    expect(style.layers.map(l => l.id)).toEqual(['flyover-base-bg', 'flyover-hillshade', 'flyover-satellite', 'flyover-route-base', 'flyover-route-progress'])
    expect(style.layers[2].layout).toEqual({ visibility: 'none' })
    expect(style.glyphs).toBe('g')
  })
})

describe('flat terrain camera', () => {
  it('stays at height 0 with finite values throughout', () => {
    const camera = createFlyoverCamera(points, {
      ...cameraParams,
      terrainExaggeration: 0,
      cameraDistance: 'near',
      followPitchDeg: 75,
    })
    for (let tMs = 0; tMs <= camera.durationMs; tMs += 500) {
      const { camera: state, markerAlpha } = camera.frameAt(tMs)
      expect(state.target.altM).toBeCloseTo(0, 6)
      expect(markerAlpha).toBe(1)
      for (const value of [state.distanceM, state.pitchDeg, state.bearingDeg, state.target.lat, state.target.lng]) {
        expect(Number.isFinite(value)).toBe(true)
      }
    }
  })

  it('backs off only beyond the default exaggeration', () => {
    const distance = (terrainExaggeration?: number) => createFlyoverCamera(points, {
      ...cameraParams,
      terrainExaggeration,
    }).followDistanceM
    expect(distance(3)).toBeCloseTo(distance(undefined) * 2, 6)
    expect(distance(1)).toBe(distance(undefined))
    expect(distance(0)).toBe(distance(undefined))
  })

  it('stretches the GPS altitude by the exaggeration while the terrain is not loaded', () => {
    const altitudeAt = (terrainExaggeration?: number) => createFlyoverCamera(points, {
      ...cameraParams,
      terrainExaggeration,
    }).frameAt(15_000).camera.target.altM
    expect(altitudeAt(3)).toBeCloseTo(altitudeAt(undefined) * 2, 3)
  })
})

describe('renderer exaggeration', () => {
  const handle = () => ({
    canvas: document.createElement('canvas'),
    setColors: vi.fn(),
    setRouteStyle: vi.fn(),
    setSky: vi.fn(),
    setBaseMap: vi.fn(),
    shownBaseMap: vi.fn(() => 'satellite' as const),
    setTerrain: vi.fn(),
    setBaseMapErrorListener: vi.fn(),
    isHolding: vi.fn(() => false),
    setContours: vi.fn(),
    setBaseLabelsHidden: vi.fn(),
    setOverlayErrorListener: vi.fn(),
    setSize: vi.fn(),
    setVerticalFov: vi.fn(),
    groundAt: vi.fn(() => null),
    render: vi.fn(),
    settle: vi.fn(async () => {}),
    project: vi.fn(() => ({
      x: 0,
      y: 0,
    })),
    dispose: vi.fn(),
  }) satisfies FlyoverMapHandle

  beforeEach(() => {
    vi.mocked(loadElevationSampler).mockResolvedValue({
      sampler: () => 100,
      zoom: 12,
      tileCount: 1,
    })
  })
  afterEach(() => vi.clearAllMocks())

  it('gives the map and the camera the same value, and loads the terrain once per activity', async () => {
    const data = makeOverlayTestData({
      timeline: true,
      heartRate: false,
    })
    const map = handle()
    vi.mocked(createFlyoverMap).mockResolvedValue(map)
    for (const terrainExaggeration of [undefined, 3, 0]) {
      const renderer = createFlyoverRenderer({
        data,
        options: {
          ...OVERLAY_TEST_OPTIONS,
          baseRouteColors: {
            light: 'g',
            dark: 'g',
            image: 'g',
          },
          terrainExaggeration,
        } as ShareVideoOptions,
        size: OVERLAY_TEST_SIZE,
      })
      await renderer.prepareFrame?.(15_000)
      const value = terrainExaggeration ?? 1.5
      expect(map.setTerrain).toHaveBeenLastCalledWith(value)
      expect(map.render.mock.lastCall?.[0].camera.target.altM).toBeCloseTo(100 * value, 6)
      renderer.dispose?.()
    }
    expect(loadElevationSampler).toHaveBeenCalledTimes(1)
    expect(loadElevationSampler).toHaveBeenCalledWith(expect.anything(), 1)
  })
})

describe('buildStyle contour lines', () => {
  const base = {
    route: [[121, 24], [121.001, 24]] as [number, number][],
    colors: {
      track: 'red',
      base: 'white',
    },
  }

  it('adds nothing without them', () => {
    const style = buildStyle(base)
    expect(style).toEqual(buildStyle({
      ...base,
      contourTiles: null,
      hideBaseLabels: false,
    }))
    expect(style.layers.map(l => l.id)).toEqual(['flyover-satellite', 'flyover-route-base', 'flyover-route-progress'])
    expect(style.glyphs).toBeUndefined()
  })

  it('puts them right below the route', () => {
    const style = buildStyle({
      ...base,
      contourTiles: 'flyover-dem-contour://{z}/{x}/{y}',
    })
    expect(style.layers.map(l => l.id)).toEqual(['flyover-satellite', 'flyover-contour-line', 'flyover-route-base', 'flyover-route-progress'])
  })
})
