import { describe, expect, it } from 'vitest'
import { createDemoTrailRoute } from './demoRoute'

describe('createDemoTrailRoute', () => {
  it('has a track, altitude and stats', () => {
    const { name, data } = createDemoTrailRoute('Demo')
    expect(name).toBe('Demo')
    expect(data.trackPoints.length).toBeGreaterThan(100)
    expect(data.stats.maxElevationM).toBe(3422)
    expect(data.stats.ascentM).toBeGreaterThan(400)
    expect(data.stats.distanceKm).toBeGreaterThan(1)
  })
})
