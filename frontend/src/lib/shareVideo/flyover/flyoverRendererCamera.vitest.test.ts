import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadElevationSampler } from './demSampler'
import { createFlyoverCamera } from './flyoverCamera'
import type * as FlyoverCameraModule from './flyoverCamera'
import { createFlyoverMap, type FlyoverMapHandle } from './flyoverMap'
import { createFlyoverRenderer } from './flyoverRenderer'
import { makeOverlayTestData, OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE } from './overlayTestContext'
import type { ShareVideoOptions } from '../types'

vi.mock('./flyoverMap', () => ({ createFlyoverMap: vi.fn() }))
vi.mock('./demSampler', () => ({ loadElevationSampler: vi.fn() }))
vi.mock('./flyoverCamera', async (importOriginal) => {
  const actual = await importOriginal<typeof FlyoverCameraModule>()
  return {
    ...actual,
    createFlyoverCamera: vi.fn(actual.createFlyoverCamera),
  }
})

const RENDER_OPTIONS = {
  ...OVERLAY_TEST_OPTIONS,
  baseRouteColors: {
    light: 'gray',
    dark: 'gray',
    image: 'gray',
  },
} as ShareVideoOptions

const ELEVATION = {
  sampler: () => 0,
  zoom: 12,
  tileCount: 1,
}

const handle = {
  setColors: vi.fn(),
  setRouteStyle: vi.fn(),
  setSky: vi.fn(),
  setBaseMap: vi.fn(),
  setTerrain: vi.fn(),
  setBaseMapErrorListener: vi.fn(),
  setContours: vi.fn(),
  setBaseLabelsHidden: vi.fn(),
  setOverlayErrorListener: vi.fn(),
  setSize: vi.fn(),
  setVerticalFov: vi.fn(),
  render: vi.fn(),
  settle: vi.fn(() => Promise.resolve()),
  dispose: vi.fn(),
} as unknown as FlyoverMapHandle

/** Cameras built with terrain heights, i.e. the rebuilds after the terrain has loaded. */
const terrainBuilds = () => vi.mocked(createFlyoverCamera).mock.calls.filter(([, params]) => params.terrain).length

describe('flyover renderer camera', () => {
  beforeEach(() => {
    vi.mocked(createFlyoverMap).mockResolvedValue(handle)
    vi.mocked(loadElevationSampler).mockResolvedValue(ELEVATION)
  })
  afterEach(() => {
    vi.clearAllMocks()
  })

  function setup(data = makeOverlayTestData({
    timeline: true,
    heartRate: false,
  })) {
    return createFlyoverRenderer({
      data,
      options: RENDER_OPTIONS,
      size: OVERLAY_TEST_SIZE,
    })
  }

  it('builds the camera with terrain once, however many frames are prepared', async () => {
    const renderer = setup()
    for (const tMs of [0, 33, 66, 99, 132]) {
      await renderer.prepareFrame?.(tMs)
    }
    expect(terrainBuilds()).toBe(1)
    renderer.dispose?.()
  })

  it('builds it once for each renderer of the same activity, loading the terrain once', async () => {
    const data = makeOverlayTestData({
      timeline: true,
      heartRate: false,
    })
    for (const renderer of [setup(data), setup(data)]) {
      await renderer.prepareFrame?.(0)
      await renderer.prepareFrame?.(33)
      renderer.dispose?.()
    }
    expect(terrainBuilds()).toBe(2)
    expect(loadElevationSampler).toHaveBeenCalledTimes(1)
  })

  it('tries again after the terrain failed to load', async () => {
    vi.mocked(loadElevationSampler).mockRejectedValueOnce(new Error('offline'))
    const renderer = setup()
    await expect(renderer.prepareFrame?.(0)).rejects.toThrow('offline')
    await renderer.prepareFrame?.(0)
    await renderer.prepareFrame?.(33)
    expect(loadElevationSampler).toHaveBeenCalledTimes(2)
    expect(terrainBuilds()).toBe(1)
    renderer.dispose?.()
  })

  it('builds it again when building it with terrain threw', async () => {
    const renderer = setup()
    vi.mocked(createFlyoverCamera).mockImplementationOnce(() => {
      throw new Error('broken build')
    })
    await expect(renderer.prepareFrame?.(0)).rejects.toThrow('broken build')
    await renderer.prepareFrame?.(0)
    await renderer.prepareFrame?.(33)
    // The failed build and the one that replaced it.
    expect(terrainBuilds()).toBe(2)
    renderer.dispose?.()
  })
})
