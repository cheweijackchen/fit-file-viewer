import { describe, expect, it } from 'vitest'
import { createPathProgress } from './pathProgress'

const L = [{
  x: 0,
  y: 0 
}, {
  x: 10,
  y: 0 
}, {
  x: 10,
  y: 10 
}]

describe('createPathProgress', () => {
  it('computes total length and points on an L path', () => {
    const path = createPathProgress(L)
    expect(path.totalLength).toBe(20)
    expect(path.pointAt(0)).toEqual({
      x: 0,
      y: 0 
    })
    expect(path.pointAt(0.5)).toEqual({
      x: 10,
      y: 0 
    })
    expect(path.pointAt(0.75)).toEqual({
      x: 10,
      y: 5 
    })
    expect(path.pointAt(1)).toEqual({
      x: 10,
      y: 10 
    })
  })

  it('clamps the fraction', () => {
    const path = createPathProgress(L)
    expect(path.pointAt(-1)).toEqual({
      x: 0,
      y: 0 
    })
    expect(path.pointAt(5)).toEqual({
      x: 10,
      y: 10 
    })
  })

  it('partialPath ends exactly at pointAt', () => {
    const path = createPathProgress(L)
    for (const f of [0, 0.25, 0.5, 0.75, 1]) {
      const partial = path.partialPath(f)
      expect(partial[partial.length - 1]).toEqual(path.pointAt(f))
    }
    expect(path.partialPath(0.75)).toEqual([{
      x: 0,
      y: 0 
    }, {
      x: 10,
      y: 0 
    }, {
      x: 10,
      y: 5 
    }])
  })

  it('handles zero-length segments', () => {
    const path = createPathProgress([{
      x: 0,
      y: 0 
    }, {
      x: 0,
      y: 0 
    }, {
      x: 10,
      y: 0 
    }, {
      x: 10,
      y: 0 
    }])
    expect(path.totalLength).toBe(10)
    expect(path.pointAt(0.5)).toEqual({
      x: 5,
      y: 0 
    })
    expect(path.pointAt(1)).toEqual({
      x: 10,
      y: 0 
    })
  })

  it('handles empty, single and all-identical points', () => {
    const empty = createPathProgress([])
    expect(empty.partialPath(0.5)).toEqual([])
    expect(empty.pointAt(0.5)).toEqual({
      x: 0,
      y: 0 
    })
    const single = createPathProgress([{
      x: 3,
      y: 4 
    }])
    expect(single.totalLength).toBe(0)
    expect(single.pointAt(0.7)).toEqual({
      x: 3,
      y: 4 
    })
    expect(single.partialPath(1)).toEqual([{
      x: 3,
      y: 4 
    }])
    const same = createPathProgress([{
      x: 1,
      y: 1 
    }, {
      x: 1,
      y: 1 
    }])
    expect(same.pointAt(0.5)).toEqual({
      x: 1,
      y: 1 
    })
  })

  describe('segmentAt', () => {
    const path = createPathProgress([{
      x: 0,
      y: 0 
    }, {
      x: 10,
      y: 0 
    }, {
      x: 10,
      y: 30 
    }])

    it('gives the segment index and the share along it', () => {
      expect(path.segmentAt(0)).toEqual({
        index: 0,
        local: 0 
      })
      expect(path.segmentAt(0.125)).toEqual({
        index: 0,
        local: 0.5 
      })
      const second = path.segmentAt(0.25 + (0.75 * 0.5))
      expect(second.index).toBe(1)
      expect(second.local).toBeCloseTo(0.5, 9)
    })

    it('ends on the last segment at local 1 and is clamped', () => {
      expect(path.segmentAt(1)).toEqual({
        index: 1,
        local: 1 
      })
      expect(path.segmentAt(7)).toEqual(path.segmentAt(1))
      expect(path.segmentAt(Number.NaN)).toEqual(path.segmentAt(0))
    })

    it('is 0 / 0 for empty or single-point paths', () => {
      expect(createPathProgress([]).segmentAt(0.5)).toEqual({
        index: 0,
        local: 0 
      })
      expect(createPathProgress([{
        x: 1,
        y: 1 
      }]).segmentAt(0.5)).toEqual({
        index: 0,
        local: 0 
      })
    })
  })
})
