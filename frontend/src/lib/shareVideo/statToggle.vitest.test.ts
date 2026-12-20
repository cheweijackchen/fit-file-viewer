import { describe, expect, it } from 'vitest'
import { canToggleStat, toggleStat } from './statToggle'
import type { ShareStatKey } from './types'

const ORDER: ShareStatKey[] = ['distance', 'duration', 'ascent', 'pace', 'speed', 'avgHeartRate']

describe('canToggleStat', () => {
  it('blocks unchecking the last selected stat', () => {
    expect(canToggleStat(['distance'], 'distance')).toBe(false)
    expect(canToggleStat(['distance', 'pace'], 'distance')).toBe(true)
  })

  it('blocks checking more than 5', () => {
    const five: ShareStatKey[] = ['distance', 'duration', 'ascent', 'pace', 'speed']
    expect(canToggleStat(five, 'avgHeartRate')).toBe(false)
    expect(canToggleStat(five, 'pace')).toBe(true)
    expect(canToggleStat(five.slice(0, 4), 'avgHeartRate')).toBe(true)
  })
})

describe('toggleStat', () => {
  it('adds in display order', () => {
    expect(toggleStat(['distance', 'pace'], 'duration', ORDER)).toEqual(['distance', 'duration', 'pace'])
  })

  it('removes a stat', () => {
    expect(toggleStat(['distance', 'pace'], 'pace', ORDER)).toEqual(['distance'])
  })

  it('ignores illegal toggles and does not mutate', () => {
    const one: ShareStatKey[] = ['distance']
    expect(toggleStat(one, 'distance', ORDER)).toEqual(['distance'])
    const five: ShareStatKey[] = ['distance', 'duration', 'ascent', 'pace', 'speed']
    expect(toggleStat(five, 'avgHeartRate', ORDER)).toEqual(five)
    expect(five).toHaveLength(5)
  })
})
