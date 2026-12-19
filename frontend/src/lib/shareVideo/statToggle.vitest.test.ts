import { describe, expect, it } from 'vitest'
import { canToggleStat, toggleStat } from './statToggle'
import type { ShareStatKey } from './types'

const ORDER: ShareStatKey[] = ['distance', 'duration', 'ascent', 'pace', 'speed', 'avgHeartRate']

describe('canToggleStat', () => {
  it('blocks unchecking the last selected stat', () => {
    expect(canToggleStat(['distance'], 'distance')).toBe(false)
    expect(canToggleStat(['distance', 'pace'], 'distance')).toBe(true)
  })

  it('blocks checking more than 4', () => {
    const four: ShareStatKey[] = ['distance', 'duration', 'ascent', 'pace']
    expect(canToggleStat(four, 'speed')).toBe(false)
    expect(canToggleStat(four, 'pace')).toBe(true)
    expect(canToggleStat(four.slice(0, 3), 'speed')).toBe(true)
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
    const four: ShareStatKey[] = ['distance', 'duration', 'ascent', 'pace']
    expect(toggleStat(four, 'speed', ORDER)).toEqual(four)
    expect(four).toHaveLength(4)
  })
})
