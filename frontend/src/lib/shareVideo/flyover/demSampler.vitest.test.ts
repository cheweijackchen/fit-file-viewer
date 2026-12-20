import { describe, expect, it } from 'vitest'
import { boundsAround, chooseDemZoom, createElevationSampler, decodeTerrarium, demTileKey } from './demSampler'

describe('decodeTerrarium', () => {
  it('decodes sea level, a mountain and fractions', () => {
    expect(decodeTerrarium(128, 0, 0)).toBe(0)
    expect(decodeTerrarium(139, 200, 128)).toBeCloseTo(((139 - 128) * 256) + 200.5, 6)
    expect(decodeTerrarium(127, 255, 0)).toBe(-1)
  })
})

describe('createElevationSampler', () => {
  const zoom = 10
  // Equator tile 512/511 region: a plane rising 1 m per pixel eastwards, flat north-south.
  function plane(x: number, y: number) {
    const tile = new Float32Array(256 * 256)
    for (let row = 0; row < 256; row++) {
      for (let col = 0; col < 256; col++) {
        tile[(row * 256) + col] = (x * 256) + col
      }
    }
    return [demTileKey(x, y), tile] as const
  }
  const tiles = new Map([plane(512, 511), plane(513, 511), plane(512, 512), plane(513, 512)])
  const sampler = createElevationSampler(tiles, zoom, 1.5)
  const lngPerPixel = 360 / (256 * (2 ** zoom))

  it('interpolates bilinearly and applies the exaggeration', () => {
    const lng = (512 * 256 * lngPerPixel) - 180 // west edge of tile 512
    const at = (offsetPx: number) => sampler(lng + (offsetPx * lngPerPixel), 0.001)
    // pixel centers: world pixel gx = 512*256 + col has value gx; the sample at offset o px is gx = base + o - 0.5
    expect(at(10.5)).toBeCloseTo(((512 * 256) + 10) * 1.5, 3)
    expect(at(11)).toBeCloseTo(((512 * 256) + 10.5) * 1.5, 3)
  })

  it('reads across tile borders', () => {
    const lng = (513 * 256 * lngPerPixel) - 180 // exactly on the border of tiles 512 and 513
    expect(sampler(lng, 0.001)).toBeCloseTo((((513 * 256) - 0.5)) * 1.5, 3)
  })

  it('returns null outside the loaded tiles', () => {
    expect(sampler(10, 0.001)).toBeNull()
  })
})

describe('chooseDemZoom', () => {
  it('uses the highest zoom for a small area and falls back for a big one within the tile budget', () => {
    const small = boundsAround([{
      lat: 24.1,
      lng: 121.3 
    }, {
      lat: 24.17,
      lng: 121.36 
    }], 6000)
    const smallRange = chooseDemZoom(small)
    expect(smallRange.zoom).toBe(12)
    expect((smallRange.x1 - smallRange.x0 + 1) * (smallRange.y1 - smallRange.y0 + 1)).toBeLessThanOrEqual(30)

    const big = boundsAround([{
      lat: 23,
      lng: 120 
    }, {
      lat: 25.3,
      lng: 122 
    }], 6000)
    const bigRange = chooseDemZoom(big)
    expect(bigRange.zoom).toBeLessThan(12)
    expect((bigRange.x1 - bigRange.x0 + 1) * (bigRange.y1 - bigRange.y0 + 1)).toBeLessThanOrEqual(30)
  })
})
