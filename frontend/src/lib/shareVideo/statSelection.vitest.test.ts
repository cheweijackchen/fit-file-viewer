import { describe, expect, it } from 'vitest'
import { getAvailableStatKeys, getDefaultStatKeys, isHikingActivity, limitStatKeys, MAX_SELECTED_STATS } from './statSelection'
import type { ShareStats } from '../shareImage/types'

function stats(overrides: Partial<ShareStats> = {}): ShareStats {
  return {
    distanceKm: 10,
    ascentM: 100,
    durationSec: 3600,
    maxElevationM: 500,
    avgHeartRate: 140,
    avgPaceSecPerKm: 360,
    avgSpeedKmh: 10,
    activityName: 'x',
    ...overrides,
  }
}

describe('isHikingActivity', () => {
  it('uses 25 m/km as the threshold', () => {
    expect(isHikingActivity(stats({
      distanceKm: 10,
      ascentM: 250 
    }))).toBe(true)
    expect(isHikingActivity(stats({
      distanceKm: 10,
      ascentM: 249 
    }))).toBe(false)
  })

  it('guards zero distance and missing ascent', () => {
    expect(isHikingActivity(stats({
      distanceKm: 0,
      ascentM: 500 
    }))).toBe(false)
    expect(isHikingActivity(stats({ ascentM: 0 }))).toBe(false)
    expect(isHikingActivity(stats({ ascentM: Number.NaN }))).toBe(false)
  })
})

describe('getDefaultStatKeys', () => {
  it('hiking: distance, ascent, duration', () => {
    expect(getDefaultStatKeys(stats({ ascentM: 900 }))).toEqual(['distance', 'ascent', 'duration'])
  })

  it('running: distance, pace, duration', () => {
    expect(getDefaultStatKeys(stats())).toEqual(['distance', 'pace', 'duration'])
  })

  it('drops unavailable keys', () => {
    expect(getDefaultStatKeys(stats({ avgPaceSecPerKm: null }))).toEqual(['distance', 'duration'])
  })

  it('falls back to other available keys when no preferred key exists', () => {
    const only = stats({
      distanceKm: 0,
      durationSec: 0,
      avgPaceSecPerKm: null,
      ascentM: null 
    })
    expect(getDefaultStatKeys(only)).toEqual(['speed', 'avgHeartRate', 'maxElevation'])
  })

  it('is empty when nothing exists', () => {
    const none = stats({
      distanceKm: 0,
      durationSec: 0,
      ascentM: null,
      avgPaceSecPerKm: null,
      avgSpeedKmh: null,
      avgHeartRate: null,
      maxElevationM: null,
    })
    expect(getDefaultStatKeys(none)).toEqual([])
  })

  it('never exceeds the max', () => {
    expect(getDefaultStatKeys(stats()).length).toBeLessThanOrEqual(MAX_SELECTED_STATS)
    expect(MAX_SELECTED_STATS).toBe(5)
  })
})

describe('getAvailableStatKeys', () => {
  it('lists only keys with values', () => {
    expect(getAvailableStatKeys(stats({
      ascentM: null,
      avgHeartRate: null,
      avgSpeedKmh: null,
      maxElevationM: null 
    })))
      .toEqual(['distance', 'duration', 'pace'])
  })

  it('offers a measured 0 m ascent', () => {
    expect(getAvailableStatKeys(stats({ ascentM: 0 }))).toContain('ascent')
  })
})

describe('limitStatKeys', () => {
  const keys = ['distance', 'duration', 'ascent', 'pace', 'speed'] as const

  it('keeps the first `max` keys in order and does not mutate', () => {
    expect(limitStatKeys(keys, 3)).toEqual(['distance', 'duration', 'ascent'])
    expect(keys).toHaveLength(5)
  })

  it('defaults to the global maximum and leaves shorter selections alone', () => {
    expect(limitStatKeys(keys)).toEqual([...keys])
    expect(limitStatKeys(['distance'], 3)).toEqual(['distance'])
  })
})
