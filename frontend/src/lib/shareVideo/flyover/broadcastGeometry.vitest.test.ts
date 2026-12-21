import { describe, expect, it } from 'vitest'
import {
  cumulativeFractions,
  decimate,
  fitMinimap,
  pickInkColor,
  shrinkToFit,
  slantedPlate,
  truncateToWidth,
  walkedPolyline,
} from './broadcastGeometry'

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

describe('decimate / walkedPolyline', () => {
  it('keeps the ends and the limit', () => {
    const items = Array.from({ length: 1000 }, (_, i) => i)
    const result = decimate(items, 50)
    expect(result).toHaveLength(50)
    expect(result[0]).toBe(0)
    expect(result[49]).toBe(999)
    expect(decimate([1, 2], 50)).toEqual([1, 2])
  })

  const line = [{
    x: 0,
    y: 0 
  }, {
    x: 10,
    y: 0 
  }, {
    x: 10,
    y: 10 
  }]
  const fractions = cumulativeFractions(line)

  it('computes length fractions', () => {
    expect(fractions).toEqual([0, 0.5, 1])
    expect(cumulativeFractions([{
      x: 1,
      y: 1 
    }, {
      x: 1,
      y: 1 
    }])).toEqual([0, 0])
  })

  it('cuts the line at the progress with an interpolated end', () => {
    expect(walkedPolyline(line, fractions, 0)).toEqual([line[0]])
    expect(walkedPolyline(line, fractions, 0.75)).toEqual([line[0], line[1], {
      x: 10,
      y: 5 
    }])
    expect(walkedPolyline(line, fractions, 1)).toEqual(line)
  })
})
