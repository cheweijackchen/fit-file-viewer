import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildStyle, createFlyoverMap } from './flyoverMap'

const setPaintProperty = vi.fn()

vi.mock('maplibre-gl', () => ({
  Map: class {
    on() {}
    off() {}
    once(_event: string, done: () => void) {
      done()
    }

    setPaintProperty = setPaintProperty
    getCanvas() {
      return document.createElement('canvas')
    }

    calculateCameraOptionsFromCameraLngLatAltRotation() {
      return {}
    }

    jumpTo() {}
    redraw() {}
    resize() {}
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
