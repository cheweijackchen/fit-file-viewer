import { describe, expect, it, vi } from 'vitest'
import { clampBackgroundTransform, computeCoverRect, drawVideoBackground } from './background'

const CENTER = {
  zoom: 1,
  centerX: 0.5,
  centerY: 0.5 
}

function expectCovers(rect: { x: number; y: number; width: number; height: number; }, w: number, h: number) {
  expect(rect.x).toBeLessThanOrEqual(1e-6)
  expect(rect.y).toBeLessThanOrEqual(1e-6)
  expect(rect.x + rect.width).toBeGreaterThanOrEqual(w - 1e-6)
  expect(rect.y + rect.height).toBeGreaterThanOrEqual(h - 1e-6)
}

describe('computeCoverRect', () => {
  it('covers a frame with a wider image (crops sides)', () => {
    const rect = computeCoverRect(4000, 1000, 1080, 1920, CENTER)
    expect(rect.height).toBeCloseTo(1920)
    expect(rect.width).toBeCloseTo(7680)
    expect(rect.x).toBeCloseTo(-(7680 - 1080) / 2)
    expect(rect.y).toBeCloseTo(0)
  })

  it('covers a frame with a taller image (crops top/bottom)', () => {
    const rect = computeCoverRect(1000, 4000, 1080, 1920, CENTER)
    expect(rect.width).toBeCloseTo(1080)
    expect(rect.height).toBeCloseTo(4320)
    expect(rect.y).toBeCloseTo(-(4320 - 1920) / 2)
  })

  it('applies zoom', () => {
    const rect = computeCoverRect(1080, 1920, 1080, 1920, {
      ...CENTER,
      zoom: 2 
    })
    expect(rect.width).toBeCloseTo(2160)
    expect(rect.height).toBeCloseTo(3840)
    expectCovers(rect, 1080, 1920)
  })

  it('keeps full coverage for out-of-range centers', () => {
    for (const [cx, cy] of [[0, 0], [1, 1], [-5, 9], [0.1, 0.9]]) {
      const rect = computeCoverRect(3000, 2000, 1080, 1920, {
        zoom: 2.5,
        centerX: cx,
        centerY: cy 
      })
      expectCovers(rect, 1080, 1920)
    }
  })

  it('places the requested center at the frame center when possible', () => {
    const rect = computeCoverRect(3000, 3000, 1080, 1920, {
      zoom: 2,
      centerX: 0.4,
      centerY: 0.6 
    })
    expect(rect.x + (0.4 * rect.width)).toBeCloseTo(540)
    expect(rect.y + (0.6 * rect.height)).toBeCloseTo(960)
  })
})

describe('clampBackgroundTransform', () => {
  it('clamps zoom to [1, 4]', () => {
    expect(clampBackgroundTransform(1000, 1000, 1080, 1920, {
      ...CENTER,
      zoom: 0.2 
    }).zoom).toBe(1)
    expect(clampBackgroundTransform(1000, 1000, 1080, 1920, {
      ...CENTER,
      zoom: 9 
    }).zoom).toBe(4)
  })

  it('clamps the center and returns a new object', () => {
    const input = {
      zoom: 2,
      centerX: 0,
      centerY: 1 
    }
    const out = clampBackgroundTransform(1080, 1920, 1080, 1920, input)
    expect(out).not.toBe(input)
    expect(input).toEqual({
      zoom: 2,
      centerX: 0,
      centerY: 1 
    })
    expect(out.centerX).toBeCloseTo(0.25)
    expect(out.centerY).toBeCloseTo(0.75)
  })

  it('pins the center to 0.5 on an axis with no slack', () => {
    const out = clampBackgroundTransform(1080, 1920, 1080, 1920, {
      zoom: 1,
      centerX: 0.1,
      centerY: 0.9 
    })
    expect(out.centerX).toBe(0.5)
    expect(out.centerY).toBe(0.5)
  })
})

describe('drawVideoBackground', () => {
  const colors = {
    light: 'lightcolor',
    dark: 'darkcolor' 
  }
  function ctxMock() {
    return {
      save: vi.fn(),
      restore: vi.fn(),
      fillRect: vi.fn(),
      drawImage: vi.fn(),
      fillStyle: '',
    } as unknown as CanvasRenderingContext2D
  }

  it('fills light and dark', () => {
    const ctx = ctxMock()
    drawVideoBackground(ctx, { kind: 'light' }, {
      width: 10,
      height: 20 
    }, colors)
    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, 10, 20)
    expect(ctx.drawImage).not.toHaveBeenCalled()
  })

  it('draws the image covering the frame', () => {
    const ctx = ctxMock()
    const image = {} as CanvasImageSource
    drawVideoBackground(ctx, {
      kind: 'image',
      image,
      imageWidth: 100,
      imageHeight: 100,
      transform: CENTER 
    }, {
      width: 10,
      height: 20 
    }, colors)
    expect(ctx.drawImage).toHaveBeenCalledWith(image, -5, 0, 20, 20)
  })
})
