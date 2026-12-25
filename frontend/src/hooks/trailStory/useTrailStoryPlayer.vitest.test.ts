import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { StageView, VideoFrameRenderer } from '@/lib/shareVideo/types'
import { FIRST_MAP_TIMEOUT_MS, SETTLE_MS } from '@/lib/trailStory/playerController'
import { useTrailStoryPlayer } from './useTrailStoryPlayer'

const size = {
  width: 1080,
  height: 1920,
}
const layout = {
  frame: {
    x: 100,
    y: 16,
    width: 360,
    height: 640,
  },
  stage: {
    x: 0,
    y: 0,
    width: 560,
    height: 672,
  },
}
const videoView: StageView = {
  target: {
    lat: 24,
    lng: 121,
  },
  distanceM: 1000,
  bearingDeg: 0,
  pitchDeg: 45,
  aimOffsetDeg: 0,
}

function setup(disabled = false, mapReady = true) {
  const map = { ready: mapReady }
  const drawStage = vi.fn<NonNullable<VideoFrameRenderer['drawStage']>>(() => map.ready)
  const renderer: VideoFrameRenderer = {
    durationMs: 1000,
    drawFrame: vi.fn(),
    drawStage,
    viewAt: () => videoView,
  }
  const canvas = document.createElement('canvas')
  vi.spyOn(canvas, 'getContext').mockReturnValue({} as CanvasRenderingContext2D as never)
  const hook = renderHook(props => useTrailStoryPlayer({
    canvas,
    renderer,
    size,
    layout,
    disabled: props.disabled,
    cameraKey: props.cameraKey,
    resetKey: props.resetKey,
  }), {
    initialProps: {
      disabled,
      cameraKey: 'auto',
      resetKey: 'a',
    },
  })
  const advance = (ms: number) => act(() => {
    vi.advanceTimersByTime(ms)
  })
  const lastDrawn = () => drawStage.mock.lastCall?.[1] as number
  const lastStage = () => drawStage.mock.lastCall![2]
  const explore = () => act(() => result().moveView(view => ({
    ...view,
    distanceM: 500,
  })))
  const result = () => hook.result.current
  return {
    ...hook,
    canvas,
    drawStage,
    map,
    advance,
    lastDrawn,
    lastStage,
    explore,
  }
}

describe('useTrailStoryPlayer', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('plays, pauses and holds the position', () => {
    const { result, advance } = setup()
    act(() => result.current.play())
    expect(result.current.isPlaying).toBe(true)
    advance(500)
    act(() => result.current.pause())
    const at = result.current.getTime()
    expect(at).toBeGreaterThan(400)
    advance(500)
    expect(result.current.getTime()).toBe(at)
    expect(result.current.displayMs).toBe(at)
    expect(result.current.isPlaying).toBe(false)
  })

  it('seeks within the video and draws that frame', () => {
    const { result, advance, lastDrawn } = setup()
    const listener = vi.fn()
    result.current.subscribeTime(listener)
    act(() => result.current.seek(400))
    advance(20)
    expect(lastDrawn()).toBe(400)
    expect(listener).toHaveBeenLastCalledWith(400)
    act(() => result.current.seek(5000))
    expect(result.current.displayMs).toBe(1000)
    act(() => result.current.seek(-1))
    expect(result.current.displayMs).toBe(0)
  })

  it('stops at the end, and playing again starts over', () => {
    const { result, advance, lastDrawn } = setup()
    act(() => result.current.play())
    advance(1500)
    expect(result.current.isPlaying).toBe(false)
    expect(result.current.displayMs).toBe(1000)
    expect(lastDrawn()).toBe(1000)
    act(() => result.current.play())
    expect(result.current.getTime()).toBe(0)
    expect(result.current.isPlaying).toBe(true)
  })

  it('keeps repainting for a while after a seek, then stops', () => {
    const { result, advance, drawStage } = setup()
    act(() => result.current.seek(400))
    drawStage.mockClear()
    advance(1000)
    expect(drawStage.mock.calls.length).toBeGreaterThan(5)
    advance(SETTLE_MS)
    drawStage.mockClear()
    advance(1000)
    expect(drawStage).not.toHaveBeenCalled()
  })

  it('keeps retrying until the map first appears, then settles from there', () => {
    const { result, advance, drawStage, map } = setup(false, false)
    act(() => result.current.seek(400))
    advance(SETTLE_MS * 3)
    drawStage.mockClear()
    advance(1000)
    expect(drawStage).toHaveBeenCalled()

    map.ready = true
    advance(SETTLE_MS - 1000)
    drawStage.mockClear()
    advance(500)
    expect(drawStage).toHaveBeenCalled()
    advance(2000)
    drawStage.mockClear()
    advance(1000)
    expect(drawStage).not.toHaveBeenCalled()
  })

  it('gives up when the map never appears', () => {
    const { result, advance, drawStage } = setup(false, false)
    act(() => result.current.seek(400))
    advance(FIRST_MAP_TIMEOUT_MS + 1000)
    drawStage.mockClear()
    advance(1000)
    expect(drawStage).not.toHaveBeenCalled()
  })

  it('does not draw while disabled or while the tab is hidden', () => {
    const disabledRun = setup(true)
    act(() => disabledRun.result.current.play())
    disabledRun.advance(500)
    expect(disabledRun.drawStage).not.toHaveBeenCalled()

    const { result, advance, drawStage } = setup()
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    act(() => {
      result.current.play()
      document.dispatchEvent(new Event('visibilitychange'))
    })
    drawStage.mockClear()
    advance(500)
    expect(drawStage).not.toHaveBeenCalled()
    hidden.mockReturnValue(false)
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    advance(100)
    expect(drawStage).toHaveBeenCalled()
  })

  it('draws sharper while paused than while playing', () => {
    const { result, advance, lastStage, canvas } = setup()
    expect(lastStage().frame.width).toBe(648)
    act(() => result.current.play())
    advance(100)
    expect(lastStage().frame.width).toBe(540)
    expect(canvas.width).toBe(lastStage().width)
    act(() => result.current.pause())
    expect(lastStage().frame.width).toBe(648)
  })

  it('reports the bearing and pitch of the camera on screen', () => {
    const { result, advance, explore } = setup()
    const listener = vi.fn()
    const unsubscribe = result.current.subscribeOrientation(listener)
    expect(listener).toHaveBeenLastCalledWith(0, 45)

    advance(100)
    explore()
    act(() => result.current.moveView(view => ({
      ...view,
      bearingDeg: 90,
    })))
    advance(100)
    expect(listener).toHaveBeenLastCalledWith(90, 45)

    unsubscribe()
    listener.mockClear()
    advance(200)
    expect(listener).not.toHaveBeenCalled()
  })

  it('starts a free view from the video camera and draws it once per frame', () => {
    const { result, advance, explore, lastStage, drawStage } = setup()
    expect(result.current.canExplore).toBe(true)
    advance(SETTLE_MS * 2)
    drawStage.mockClear()

    explore()
    explore()
    expect(result.current.isFreeView).toBe(true)
    expect(drawStage).not.toHaveBeenCalled()
    advance(20)
    expect(drawStage).toHaveBeenCalledOnce()
    expect(lastStage().view).toEqual({
      ...videoView,
      distanceM: 500,
    })
  })

  it.each([
    ['playing', (hook: ReturnType<typeof setup>) => act(() => hook.result.current.play())],
    ['seeking', (hook: ReturnType<typeof setup>) => act(() => hook.result.current.seek(300))],
    ['leaving', (hook: ReturnType<typeof setup>) => act(() => hook.result.current.exitView())],
    ['a camera setting', (hook: ReturnType<typeof setup>) => hook.rerender({
      disabled: false,
      cameraKey: 'overhead',
      resetKey: 'a',
    })],
    ['another route', (hook: ReturnType<typeof setup>) => hook.rerender({
      disabled: false,
      cameraKey: 'auto',
      resetKey: 'b',
    })],
    ['making a video', (hook: ReturnType<typeof setup>) => hook.rerender({
      disabled: true,
      cameraKey: 'auto',
      resetKey: 'a',
    })],
  ])('returns to the video view on %s', (_, leave) => {
    const hook = setup()
    hook.explore()

    leave(hook)

    expect(hook.result.current.isFreeView).toBe(false)
  })

  it.each([
    ['without a map', () => setup(false, false)],
    ['while making', () => setup(true)],
    ['while playing', () => {
      const hook = setup()
      act(() => hook.result.current.play())
      return hook
    }],
  ])('has no free view %s', (_, start) => {
    const hook = start()

    hook.explore()

    expect(hook.result.current.canExplore).toBe(false)
    expect(hook.result.current.isFreeView).toBe(false)
  })

  it('draws once on the next frame however often it seeks while paused', () => {
    const { result, drawStage, advance, lastDrawn } = setup()
    advance(SETTLE_MS + 100)
    drawStage.mockClear()

    act(() => {
      result.current.seek(200)
      result.current.seek(700)
    })
    expect(drawStage).not.toHaveBeenCalled()

    advance(20)
    expect(drawStage).toHaveBeenCalledTimes(1)
    expect(lastDrawn()).toBe(700)
  })
})
