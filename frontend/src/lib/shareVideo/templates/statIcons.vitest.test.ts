import { describe, expect, it, vi } from 'vitest'
import type { ShareStatKey } from '../types'
import { createStatIconPaths, drawStatIcon, STAT_ICON_PATHS } from './statIcons'

const SHARE_STAT_KEYS: ShareStatKey[] = ['distance', 'ascent', 'duration', 'pace', 'speed', 'avgHeartRate', 'maxElevation']

describe('statIcons', () => {
  it('has at least one path for every stat key', () => {
    expect(SHARE_STAT_KEYS.length).toBeGreaterThan(0)
    for (const key of SHARE_STAT_KEYS) {
      expect(STAT_ICON_PATHS[key].length).toBeGreaterThan(0)
    }
  })

  it('draws every path stroked in the given colour and restores the context', () => {
    class FakePath2D {
      constructor(public d: string) {}
    }
    vi.stubGlobal('Path2D', FakePath2D)
    const stroke = vi.fn()
    const ctx = {
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
      stroke,
    } as unknown as CanvasRenderingContext2D
    const paths = createStatIconPaths('ascent')
    drawStatIcon(ctx, paths, 10, 20, 96, 'gold', 1.5)
    expect(stroke).toHaveBeenCalledTimes(paths.length)
    expect(ctx.strokeStyle).toBe('gold')
    expect(ctx.lineWidth).toBe(3)
    expect(ctx.scale).toHaveBeenCalledWith(4, 4)
    expect(ctx.restore).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })
})
