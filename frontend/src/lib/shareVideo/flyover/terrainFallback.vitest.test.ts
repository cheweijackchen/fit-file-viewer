import { describe, expect, it } from 'vitest'
import { withTerrainFallback } from './terrainFallback'

const failing = (error: Error) => ({
  getElevation(): number {
    throw error
  },
})

describe('withTerrainFallback', () => {
  it('answers a lookup that is out of range with the fallback', () => {
    const terrain = failing(new RangeError('Out of range source coordinates for DEM data'))
    expect(withTerrainFallback(terrain, 1200, () => terrain.getElevation())).toBe(1200)
  })

  it('only covers the call', () => {
    const terrain = failing(new RangeError('out of range'))
    const original = terrain.getElevation
    withTerrainFallback(terrain, 0, () => undefined)
    expect(terrain.getElevation).toBe(original)
    expect(() => terrain.getElevation()).toThrow(RangeError)
  })

  it('keeps real heights and passes on other errors', () => {
    const terrain = { getElevation: () => 850 }
    expect(withTerrainFallback(terrain, 0, () => terrain.getElevation())).toBe(850)
    const broken = failing(new TypeError('broken'))
    expect(() => withTerrainFallback(broken, 0, () => broken.getElevation())).toThrow(TypeError)
  })

  it('just runs without terrain', () => {
    expect(withTerrainFallback(null, 0, () => 'done')).toBe('done')
  })
})
