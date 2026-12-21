import { describe, expect, it } from 'vitest'
import { stackBlocks, stackFromTop } from './layout'
import { measureTrack, projectTrack } from './projection'

describe('stackBlocks', () => {
  it('centers the whole group and keeps gaps', () => {
    expect(stackBlocks([100, 200, 100], 50, 1000)).toEqual([250, 400, 650])
  })

  it('supports per-boundary gaps', () => {
    expect(stackBlocks([100, 100], [20], 1000)).toEqual([390, 510])
  })

  it('handles a single block and an empty list', () => {
    expect(stackBlocks([300], 50, 1000)).toEqual([350])
    expect(stackBlocks([], 50, 1000)).toEqual([])
  })

  it('starts at 0 when the group is taller than the canvas', () => {
    expect(stackBlocks([800, 800], 40, 1000)).toEqual([0, 840])
  })
})

describe('measureTrack', () => {
  const tall = [{
    lat: 0,
    lng: 0 
  }, {
    lat: 2,
    lng: 0.5 
  }]
  const wide = [{
    lat: 0,
    lng: 0 
  }, {
    lat: 0.5,
    lng: 2 
  }]

  it('returns an empty size without points', () => {
    expect(measureTrack([], 900, 900, 10)).toEqual({
      width: 0,
      height: 0 
    })
  })

  it('shrinks the box to the real track when width limits less than height', () => {
    const size = measureTrack(tall, 900, 600, 10)
    expect(size.height).toBeCloseTo(600)
    expect(size.width).toBeLessThan(900)
  })

  it('is limited by width for a wide track', () => {
    const size = measureTrack(wide, 900, 1200, 10)
    expect(size.width).toBeCloseTo(900)
    expect(size.height).toBeLessThan(400)
  })

  it('matches the extent of projectTrack in a box of that size', () => {
    const size = measureTrack(tall, 900, 600, 10)
    const points = projectTrack(tall, {
      x: 0,
      y: 0,
      ...size 
    }, 10)
    const ys = points.map(p => p.y)
    expect(Math.min(...ys)).toBeCloseTo(10)
    expect(Math.max(...ys)).toBeCloseTo(size.height - 10)
  })

  it('collapses degenerate tracks to the padding', () => {
    expect(measureTrack([{
      lat: 1,
      lng: 1 
    }], 900, 900, 10)).toEqual({
      width: 20,
      height: 20 
    })
  })
})

describe('stackFromTop', () => {
  it('starts at the given top without centering', () => {
    expect(stackFromTop([100, 50, 80], 20, 150)).toEqual([150, 270, 340])
  })

  it('supports per-boundary gaps and an empty list', () => {
    expect(stackFromTop([10, 10], [5], 0)).toEqual([0, 15])
    expect(stackFromTop([], 5, 0)).toEqual([])
  })
})
