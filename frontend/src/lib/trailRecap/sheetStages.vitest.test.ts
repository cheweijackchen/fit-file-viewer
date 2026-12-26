import { describe, expect, it } from 'vitest'
import { clampSheetHeight, cycleSheetStage, getSheetHeights, resolveSheetStage, stepSheetStage } from './sheetStages'

const heights = getSheetHeights({
  container: 800,
  header: 60,
  preview: 220,
})

describe('getSheetHeights', () => {
  it('goes from the title row over half to all but the smallest picture', () => {
    expect(heights).toEqual({
      low: 60,
      half: 400,
      tall: 580,
    })
  })

  it('stays in order on a tiny screen', () => {
    expect(getSheetHeights({
      container: 300,
      header: 60,
      preview: 220,
    })).toEqual({
      low: 60,
      half: 80,
      tall: 80,
    })
    expect(getSheetHeights({
      container: 0,
      header: 60,
      preview: 220,
    }).tall).toBe(60)
  })
})

describe('resolveSheetStage', () => {
  const resolve = (height: number, velocityY = 0) => resolveSheetStage({
    height,
    velocityY,
    heights,
  })

  it('settles on the nearest stage after a slow drag', () => {
    expect(resolve(100)).toBe('low')
    expect(resolve(300)).toBe('half')
    expect(resolve(520)).toBe('tall')
  })

  it('goes on to the next stage after a flick', () => {
    expect(resolve(420, -1)).toBe('tall')
    expect(resolve(560, 1)).toBe('half')
    expect(resolve(380, 1)).toBe('low')
    expect(resolve(60, 1)).toBe('low')
    expect(resolve(580, -1)).toBe('tall')
  })
})

describe('moving without a drag', () => {
  it('steps and stops at either end', () => {
    expect(stepSheetStage('half', 1)).toBe('tall')
    expect(stepSheetStage('tall', 1)).toBe('tall')
    expect(stepSheetStage('low', -1)).toBe('low')
  })

  it('reaches every stage by pressing the handle', () => {
    expect(cycleSheetStage('half')).toBe('tall')
    expect(cycleSheetStage('tall')).toBe('low')
    expect(cycleSheetStage('low')).toBe('half')
  })

  it('keeps a drag inside the range', () => {
    expect(clampSheetHeight(10, heights)).toBe(60)
    expect(clampSheetHeight(900, heights)).toBe(580)
  })
})
