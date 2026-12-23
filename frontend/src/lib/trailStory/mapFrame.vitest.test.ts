import { describe, expect, it, vi } from 'vitest'
import { flyoverTemplate } from '@/lib/shareVideo/templates/flyover'
import type { ShareVideoOptions, VideoContext2D } from '@/lib/shareVideo/types'
import { createDemoTrailRoute } from './demoRoute'
import { drawAndDetectMap } from './mapFrame'

vi.mock('@/lib/shareVideo/flyover/flyoverMap', () => ({
  createFlyoverMap: vi.fn(async () => ({
    canvas: document.createElement('canvas'),
    project: () => ({
      x: 0,
      y: 0,
    }),
    setColors: vi.fn(),
    setRouteStyle: vi.fn(),
    setSize: vi.fn(),
    render: vi.fn(),
    settle: vi.fn(),
    dispose: vi.fn(),
  })),
}))
vi.mock('@/lib/shareVideo/flyover/demSampler', () => ({
  loadElevationSampler: vi.fn(async () => ({ sampler: null })),
}))

/** Every context method is a no-op; only `drawImage` matters here. */
function fakeContext() {
  const methods: Record<string | symbol, unknown> = {
    canvas: {
      width: 270,
      height: 480,
    },
  }
  return new Proxy(methods, {
    get: (target, key) => (target[key] ??= vi.fn(() => ({
      width: 0,
      addColorStop: vi.fn(),
    }))),
  }) as unknown as VideoContext2D
}

describe('drawAndDetectMap', () => {
  it('tells the placeholder from a frame of the real flyover renderer with its map', async () => {
    const route = createDemoTrailRoute('demo')
    const renderer = flyoverTemplate.createRenderer(route.data, {
      durationMs: 20_000,
      trackColor: 'gold',
      markerColor: 'white',
      backgroundColors: {
        light: 'white',
        dark: 'black',
      },
      baseRouteColors: {
        light: 'white',
        dark: 'black',
        image: 'white',
      },
    } as unknown as ShareVideoOptions)
    const ctx = fakeContext()
    const originalDrawImage = ctx.drawImage
    const draw = () => drawAndDetectMap(ctx, flyoverTemplate.size, () => renderer.drawFrame(ctx, 5000))

    expect(draw()).toBe(false)
    await vi.waitFor(() => expect(draw()).toBe(true))
    expect(ctx.drawImage).toBe(originalDrawImage)
    renderer.dispose?.()
  })
})
