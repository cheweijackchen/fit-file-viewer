import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadStandardStyle } from '@/lib/shareVideo/flyover/flyoverBaseMap'
import { createFlyoverMap } from '@/lib/shareVideo/flyover/flyoverMap'
import type { VideoStage } from '@/lib/shareVideo/types'
import { focalLengthPx } from './freeView'
import { createIdleStageRenderer, IDLE_VIEW_LIMITS, idleStartView } from './idleStageRenderer'

vi.mock('@/lib/shareVideo/flyover/flyoverBaseMap', () => ({
  getStandardStyle: () => null,
  loadStandardStyle: vi.fn(),
}))
vi.mock('@/lib/shareVideo/flyover/flyoverMap', () => ({ createFlyoverMap: vi.fn() }))

function stage(width: number, height: number, frameHeight = height): VideoStage {
  return {
    width,
    height,
    frame: {
      x: 0,
      y: 0,
      width: frameHeight * 9 / 16,
      height: frameHeight,
    },
    view: null,
  }
}

/** Meters of ground across one canvas pixel, seen straight down. */
const metersPerPx = (s: VideoStage) => idleStartView(s).distanceM / focalLengthPx(s.frame.height)

function fakeMap() {
  return {
    canvas: {
      width: 10,
      height: 10,
    },
    groundAt: vi.fn(() => null),
    setSky: vi.fn(),
    setTerrain: vi.fn(),
    setContours: vi.fn(),
    setBaseMap: vi.fn(),
    setBaseMapErrorListener: vi.fn(),
    setOverlayErrorListener: vi.fn(),
    setSize: vi.fn(),
    setVerticalFov: vi.fn(),
    render: vi.fn(),
    dispose: vi.fn(),
  }
}

const context = () => ({
  clearRect: vi.fn(),
  fillRect: vi.fn(),
  drawImage: vi.fn(),
}) as unknown as CanvasRenderingContext2D

const SETTINGS = {
  baseMap: 'satellite' as const,
  terrainExaggeration: 1.5,
  contourLines: false,
}

describe('idleStartView', () => {
  it('looks straight down, north up, at Taiwan', () => {
    const view = idleStartView(stage(800, 800))

    expect(view).toMatchObject({
      bearingDeg: 0,
      pitchDeg: 0,
    })
    expect(view.target.lat).toBeCloseTo(23.6)
    expect(view.target.lng).toBeCloseTo(121.025)
  })

  it.each([
    ['a phone', stage(660, 1150)],
    ['a desktop', stage(1150, 1150)],
    ['a wide screen', stage(2400, 1100)],
  ])('shows the whole island on %s', (_, s) => {
    // About 209 x 389 km.
    expect(metersPerPx(s) * s.width).toBeGreaterThan(209_000)
    expect(metersPerPx(s) * s.height).toBeGreaterThan(389_000)
    expect(idleStartView(s).distanceM).toBeLessThanOrEqual(IDLE_VIEW_LIMITS.maxDistanceM)
  })
})

describe('createIdleStageRenderer', () => {
  let map: ReturnType<typeof fakeMap>

  beforeEach(() => {
    vi.useFakeTimers()
    map = fakeMap()
    vi.mocked(createFlyoverMap).mockReset().mockResolvedValue(map as never)
  })

  afterEach(async () => {
    // Lets the pool close the shared map.
    await vi.runAllTimersAsync()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('draws the start view on a map without a route once it is there', async () => {
    const renderer = createIdleStageRenderer(SETTINGS)
    const ctx = context()

    expect(renderer.drawStage(ctx, 0, stage(600, 1000))).toBe(false)
    expect(ctx.clearRect).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(0)
    expect(renderer.drawStage(ctx, 0, stage(600, 1000))).toBe(true)

    expect(vi.mocked(createFlyoverMap).mock.calls[0][0]).toMatchObject({
      withoutRoute: true,
      terrainExaggeration: 1.5,
    })
    expect(map.render.mock.calls[0][0].camera).toMatchObject({
      distanceM: idleStartView(stage(600, 1000)).distanceM,
      pitchDeg: 0,
    })
    expect(renderer.viewAt(0)).toEqual(idleStartView(stage(600, 1000)))
    renderer.dispose()
  })

  it('draws a free view where the user moved it', async () => {
    const renderer = createIdleStageRenderer(SETTINGS)
    renderer.drawStage(context(), 0, stage(600, 1000))
    await vi.advanceTimersByTimeAsync(0)
    const view = {
      ...renderer.viewAt(0),
      distanceM: 5000,
      pitchDeg: 40,
    }

    renderer.drawStage(context(), 0, {
      ...stage(600, 1000),
      view,
    })

    expect(map.render.mock.calls[0][0].camera).toMatchObject({
      distanceM: 5000,
      pitchDeg: 40,
    })
    renderer.dispose()
  })

  it('keeps one map while the settings change, and closes it after the last renderer', async () => {
    const first = createIdleStageRenderer(SETTINGS)
    first.drawStage(context(), 0, stage(600, 1000))
    await vi.advanceTimersByTimeAsync(0)
    first.dispose()

    const second = createIdleStageRenderer({
      ...SETTINGS,
      terrainExaggeration: 0,
      contourLines: true,
    })
    second.drawStage(context(), 0, stage(600, 1000))

    expect(createFlyoverMap).toHaveBeenCalledOnce()
    expect(map.setTerrain).toHaveBeenLastCalledWith(0)
    expect(map.setContours).toHaveBeenLastCalledWith(true)
    second.dispose()
    await vi.runAllTimersAsync()
    expect(map.dispose).toHaveBeenCalledOnce()
  })

  it.each([
    ['stays silent about a style failing after it was disposed', false, 0],
    ['still reports it when used again after a dispose', true, 1],
  ])('%s', async (_, reused, reports) => {
    let failStyle: (error: Error) => void = () => {}
    vi.mocked(loadStandardStyle).mockReturnValue(new Promise((_resolve, reject) => {
      failStyle = reject
    }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const onBaseMapError = vi.fn()
    const renderer = createIdleStageRenderer({
      ...SETTINGS,
      baseMap: 'standard',
      onBaseMapError,
    })
    renderer.drawStage(context(), 0, stage(600, 1000))
    renderer.dispose()
    if (reused) {
      renderer.drawStage(context(), 0, stage(600, 1000))
    }

    failStyle(new Error('offline'))
    await vi.advanceTimersByTimeAsync(0)

    expect(onBaseMapError).toHaveBeenCalledTimes(reports)
    renderer.dispose()
  })

  it('gives up quietly when the map cannot be created', async () => {
    vi.mocked(createFlyoverMap).mockRejectedValue(new Error('no WebGL'))
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const renderer = createIdleStageRenderer(SETTINGS)

    renderer.drawStage(context(), 0, stage(600, 1000))
    await vi.advanceTimersByTimeAsync(0)

    expect(renderer.drawStage(context(), 0, stage(600, 1000))).toBe(false)
    expect(createFlyoverMap).toHaveBeenCalledOnce()
    expect(log).toHaveBeenCalledWith('Could not create the map', expect.any(Error))
    renderer.dispose()
  })
})
