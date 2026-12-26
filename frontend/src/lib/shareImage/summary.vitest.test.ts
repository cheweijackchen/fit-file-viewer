import { describe, expect, it } from 'vitest'
import { buildStatSegments } from './summary'

describe('buildStatSegments', () => {
  it('includes distance, ascent and time when all are positive', () => {
    expect(buildStatSegments({
      distanceKm: 12.5,
      ascentM: 800,
      durationSec: 3661 
    })).toEqual([
      {
        value: '12.50',
        unit: 'km' 
      },
      {
        value: '+800',
        unit: 'm' 
      },
      { value: '1:01:01' },
    ])
  })

  it('omits stats without data', () => {
    expect(buildStatSegments({
      distanceKm: 0,
      ascentM: null,
      durationSec: 3600 
    })).toEqual([{ value: '1:00:00' }])
  })

  it('returns an empty list when nothing is known', () => {
    expect(buildStatSegments({
      distanceKm: 0,
      ascentM: null,
      durationSec: 0 
    })).toEqual([])
  })

  it('keeps a measured 0 m ascent', () => {
    expect(buildStatSegments({
      distanceKm: 0,
      ascentM: 0,
      durationSec: 0,
    })).toEqual([{
      value: '+0',
      unit: 'm',
    }])
  })
})
