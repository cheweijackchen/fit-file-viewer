import { describe, expect, it } from 'vitest'
import { centeredInside, followScroll, timelineTicks, timelineWidth } from './timelineScale'

describe('timelineScale', () => {
  it('fills the view, and on narrow screens scrolls rather than squeeze a long video', () => {
    expect(timelineWidth(1000, 90_000, false)).toBe(1000)
    expect(timelineWidth(300, 90_000, true)).toBe(2160)
    expect(timelineWidth(300, 10_000, true)).toBe(300)
  })

  it('spaces the ticks so their labels fit', () => {
    expect(timelineTicks(10_000, 1000)).toHaveLength(11)
    expect(timelineTicks(90_000, 600)).toEqual([0, 10, 20, 30, 40, 50, 60, 70, 80, 90])
  })

  it('scrolls only when the playhead gets out of sight', () => {
    expect(followScroll(150, 0, 300, false)).toBeNull()
    expect(followScroll(600, 0, 300, false)).toBe(450)
    expect(followScroll(600, 0, 300, true)).toBe(540)
  })

  it('keeps the add button inside the view', () => {
    expect(centeredInside(0, 100, 300)).toBe(0)
    expect(centeredInside(150, 100, 300)).toBe(100)
    expect(centeredInside(300, 100, 300)).toBe(200)
  })
})
