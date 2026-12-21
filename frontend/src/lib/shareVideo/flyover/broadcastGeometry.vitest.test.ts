import { describe, expect, it } from 'vitest'
import {
  decimateIndices,
  fitMinimap,
  pickInkColor,
  shrinkToFit,
  slantedPlate,
  truncateToWidth,
  walkedUpTo,
} from './broadcastGeometry'
import { createPathProgress } from '../pathProgress'

const measure = (text: string) => text.length * 10

describe('slantedPlate', () => {
  it('leans the right edge left by the slant', () => {
    const plate = slantedPlate({
      x: 0,
      y: 10,
      width: 100,
      height: 20 
    }, 14)
    expect(plate).toEqual([
      {
        x: 0,
        y: 10 
      },
      {
        x: 100,
        y: 10 
      },
      {
        x: 86,
        y: 30 
      },
      {
        x: 0,
        y: 30 
      },
    ])
  })

  it('never slants more than the width', () => {
    expect(slantedPlate({
      x: 0,
      y: 0,
      width: 5,
      height: 5 
    }, 18)[2].x).toBe(0)
  })
})

describe('pickInkColor', () => {
  const dark = '#1f1f1f'
  const light = '#ffffff'

  it('uses dark ink on yellow and light ink on black', () => {
    expect(pickInkColor('#fcc419', [dark, light])).toBe(dark)
    expect(pickInkColor('#000000', [dark, light])).toBe(light)
  })

  it('uses dark ink on white and light ink on deep blue', () => {
    expect(pickInkColor('#ffffff', [dark, light])).toBe(dark)
    expect(pickInkColor('#1c2a8a', [dark, light])).toBe(light)
  })

  it('understands the named colors the overlay text color can be (white / black)', () => {
    expect(pickInkColor('#1c2a8a', [dark, 'white'])).toBe('white')
    expect(pickInkColor('#000000', ['WHITE', dark])).toBe('WHITE')
    expect(pickInkColor('#fcc419', ['black', 'white'])).toBe('black')
  })

  it('falls back to the first candidate for an unparsable plate color', () => {
    expect(pickInkColor('tomato', [dark, light])).toBe(dark)
  })
})

describe('truncateToWidth', () => {
  it('keeps text that fits', () => {
    expect(truncateToWidth('abc', 30, measure)).toBe('abc')
  })

  it('cuts to the longest prefix with an ellipsis that fits', () => {
    expect(truncateToWidth('abcdefgh', 50, measure)).toBe('abcd…')
  })

  it('handles a width that fits nothing', () => {
    expect(truncateToWidth('abcdefgh', 5, measure)).toBe('…')
  })

  it('does not split surrogate pairs', () => {
    expect(truncateToWidth('🏔🏔🏔🏔', 30, measure)).toBe('🏔…')
  })
})

describe('shrinkToFit', () => {
  const widthAt = (size: number) => size * 20

  it('keeps the size when it fits', () => {
    expect(shrinkToFit(24, 12, 600, widthAt)).toBe(24)
  })

  it('shrinks proportionally but not below the minimum', () => {
    expect(shrinkToFit(24, 12, 360, widthAt)).toBe(18)
    expect(shrinkToFit(24, 20, 100, widthAt)).toBe(20)
  })
})

describe('fitMinimap', () => {
  const box = {
    x: 100,
    y: 0,
    width: 112,
    height: 112 
  }

  it('centres the route, keeps the aspect ratio and puts north up', () => {
    const fit = fitMinimap([{
      x: 0,
      y: 0 
    }, {
      x: 100,
      y: 50 
    }], box, 14)
    const start = fit.project({
      x: 0,
      y: 0 
    })
    const end = fit.project({
      x: 100,
      y: 50 
    })
    expect(end.x - start.x).toBeCloseTo(84)
    expect(start.y - end.y).toBeCloseTo(42)
    expect((start.x + end.x) / 2).toBeCloseTo(156)
    expect((start.y + end.y) / 2).toBeCloseTo(56)
  })

  it('stays inside the padded box', () => {
    const fit = fitMinimap([{
      x: -5,
      y: -80 
    }, {
      x: 40,
      y: 200 
    }], box, 14)
    for (const p of [{
      x: -5,
      y: -80 
    }, {
      x: 40,
      y: 200 
    }]) {
      const q = fit.project(p)
      expect(q.x).toBeGreaterThanOrEqual(114 - 1e-9)
      expect(q.x).toBeLessThanOrEqual(198 + 1e-9)
      expect(q.y).toBeGreaterThanOrEqual(14 - 1e-9)
      expect(q.y).toBeLessThanOrEqual(98 + 1e-9)
    }
  })

  it('centres a single point and an empty route', () => {
    expect(fitMinimap([{
      x: 3,
      y: 3 
    }], box, 14).project({
      x: 3,
      y: 3 
    })).toEqual({
      x: 156,
      y: 56 
    })
    expect(fitMinimap([], box, 14).project({
      x: 1,
      y: 1 
    })).toEqual({
      x: 156,
      y: 56 
    })
  })
})

describe('decimateIndices', () => {
  it('keeps the ends and the limit', () => {
    const result = decimateIndices(1000, 50)
    expect(result).toHaveLength(50)
    expect(result[0]).toBe(0)
    expect(result[49]).toBe(999)
    expect(decimateIndices(2, 50)).toEqual([0, 1])
    expect(decimateIndices(0, 50)).toEqual([])
  })
})

describe('walkedUpTo', () => {
  // A zigzag of 2000 points: the old length-fraction cut of the decimated line drifted from the dot by up to ~19px.
  const count = 2000
  const track = Array.from({ length: count }, (_, i) => ({
    x: (i * 0.2) + (i % 2 === 0 ? 0 : 0.3),
    y: (i % 2 === 0 ? 0 : 40) + (Math.floor(i / 100) * 3),
  }))
  const path = createPathProgress(track)
  const kept = decimateIndices(count, 400)
  const decimated = kept.map(i => track[i])

  it('ends exactly on the head, so the line and the dot agree', () => {
    for (const progress of [0, 0.013, 0.1, 0.37, 0.5, 0.731, 0.99, 1]) {
      const head = path.pointAt(progress)
      const walked = walkedUpTo(decimated, kept, path.segmentAt(progress).index, head)
      expect(walked.at(-1)).toEqual(head)
    }
  })

  it('only contains decimated points the marker has already passed', () => {
    const progress = 0.5
    const { index } = path.segmentAt(progress)
    const walked = walkedUpTo(decimated, kept, index, path.pointAt(progress))
    expect(walked.slice(0, -1)).toEqual(decimated.filter((_, k) => kept[k] <= index))
  })

  it('is just the head at the very start and handles an empty line', () => {
    const head = {
      x: 1,
      y: 2 
    }
    expect(walkedUpTo([], [], 0, head)).toEqual([head])
  })
})
