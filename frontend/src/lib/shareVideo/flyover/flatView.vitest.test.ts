import { describe, expect, it } from 'vitest'
import { computeFlatView, lngLatToViewPixel, satelliteTileUrl, tilesForView } from './flatView'

describe('flat view', () => {
  const view = computeFlatView(24.14, 121.28, 8000, 540, 960)

  it('puts the center in the middle of the view', () => {
    const p = lngLatToViewPixel(view, 121.28, 24.14)
    expect(p.x).toBeCloseTo(270, 6)
    expect(p.y).toBeCloseTo(480, 6)
  })

  it('keeps north up and east to the right', () => {
    const north = lngLatToViewPixel(view, 121.28, 24.15)
    const east = lngLatToViewPixel(view, 121.29, 24.14)
    expect(north.y).toBeLessThan(480)
    expect(east.x).toBeGreaterThan(270)
  })

  it('scales with the camera distance: twice as far shows twice the ground (one zoom level less)', () => {
    const far = computeFlatView(24.14, 121.28, 16_000, 540, 960)
    expect(view.zoom - far.zoom).toBeCloseTo(1, 6)
  })

  it('covers the whole view with a modest number of tiles', () => {
    const tiles = tilesForView(view)
    expect(tiles.length).toBeGreaterThan(0)
    expect(tiles.length).toBeLessThanOrEqual(30)
    expect(Math.min(...tiles.map(t => t.left))).toBeLessThanOrEqual(0)
    expect(Math.min(...tiles.map(t => t.top))).toBeLessThanOrEqual(0)
    expect(Math.max(...tiles.map(t => t.left + t.size))).toBeGreaterThanOrEqual(540)
    expect(Math.max(...tiles.map(t => t.top + t.size))).toBeGreaterThanOrEqual(960)
  })

  it('builds Esri tile URLs in z / y / x order', () => {
    expect(satelliteTileUrl({
      z: 13,
      y: 3528,
      x: 6856 
    })).toContain('/tile/13/3528/6856')
  })
})
