import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MAP_VERTICAL_FOV_RAD } from './constants'
import { buildStyle, createFlyoverMap } from './flyoverMap'

const setPaintProperty = vi.fn()
const setVerticalFieldOfView = vi.fn()
const resize = vi.fn()
const queryTerrainElevation = vi.fn()
const redraw = vi.fn()

vi.mock('maplibre-gl', () => ({
  Map: class {
    on() {}
    off() {}
    once(_event: string, done: () => void) {
      done()
    }

    setPaintProperty = setPaintProperty
    setVerticalFieldOfView = setVerticalFieldOfView
    getCanvas() {
      return document.createElement('canvas')
    }

    calculateCameraOptionsFromCameraLngLatAltRotation() {
      return {}
    }

    jumpTo() {}
    redraw = redraw
    queryTerrainElevation = queryTerrainElevation
    resize = resize
    remove() {}
  },
}))

const params = {
  route: [[121, 24], [121.001, 24]] as [number, number][],
  colors: {
    track: 'red',
    base: 'white',
  },
  initial: {
    progress: 0,
    markerAlpha: 1,
    groundFromTerrain: true,
    camera: {
      target: {
        lng: 121,
        lat: 24,
        altM: 0,
      },
      distanceM: 500,
      bearingDeg: 0,
      pitchDeg: 0,
      aimOffsetDeg: 0,
    },
  },
  width: 1080,
  height: 1920,
}

describe('flyover route style', () => {
  beforeEach(() => setPaintProperty.mockClear())

  it('hides the remaining route from the start when asked', () => {
    const opacity = (showRemaining: boolean) => {
      const style = buildStyle({
        ...params,
        routeStyle: {
          widthScale: 1,
          showRemaining,
        },
      })
      return (style.layers[1] as { paint: Record<string, unknown>; }).paint['line-opacity']
    }
    expect(opacity(false)).toBe(0)
    expect(opacity(true)).toBe(0.55)
  })

  it('updates an existing map only when the style changes', async () => {
    const map = await createFlyoverMap(params)
    setPaintProperty.mockClear()

    map.setRouteStyle({
      widthScale: 1,
      showRemaining: true,
    })
    expect(setPaintProperty).not.toHaveBeenCalled()

    const thick = {
      widthScale: 2,
      showRemaining: false,
    }
    map.setRouteStyle(thick)
    expect(setPaintProperty.mock.calls).toEqual([
      ['flyover-route-base', 'line-width', 16],
      ['flyover-route-progress', 'line-width', 28],
      ['flyover-route-base', 'line-opacity', 0],
    ])
    setPaintProperty.mockClear()
    map.setRouteStyle(thick)
    expect(setPaintProperty).not.toHaveBeenCalled()
    map.dispose()
  })
})

describe('flyover viewport', () => {
  beforeEach(() => vi.clearAllMocks())

  it('leaves MapLibre alone while the viewport keeps its defaults', async () => {
    const map = await createFlyoverMap(params)
    setPaintProperty.mockClear()

    map.setSize(params.width, params.height)
    map.setVerticalFov(MAP_VERTICAL_FOV_RAD)

    expect(setVerticalFieldOfView).not.toHaveBeenCalled()
    expect(resize).not.toHaveBeenCalled()
    expect(setPaintProperty).not.toHaveBeenCalled()
    map.dispose()
  })

  it('applies a stage viewport once and sizes the lines by the frame height', async () => {
    const map = await createFlyoverMap(params)
    setPaintProperty.mockClear()

    for (let i = 0; i < 2; i++) {
      map.setSize(1200, 1000, 960)
      map.setVerticalFov(1)
    }

    expect(resize).toHaveBeenCalledTimes(1)
    expect(setVerticalFieldOfView.mock.calls).toEqual([[180 / Math.PI]])
    expect(setPaintProperty.mock.calls).toEqual([
      ['flyover-route-base', 'line-width', 4],
      ['flyover-route-progress', 'line-width', 7],
    ])
    map.dispose()
  })
})

describe('flyover terrain height', () => {
  it('still draws the frame when MapLibre cannot read the terrain', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const map = await createFlyoverMap(params)
    queryTerrainElevation.mockImplementation(() => {
      throw new RangeError('Out of range source coordinates for DEM data')
    })
    redraw.mockClear()

    map.render({
      ...params.initial,
      groundFromTerrain: false,
    })

    expect(redraw).toHaveBeenCalledOnce()
    expect(map.groundAt(121, 24)).toBeNull()
    map.dispose()
    warn.mockRestore()
  })
})
