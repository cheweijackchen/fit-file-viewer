import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { VideoFrameRenderer } from '@/lib/shareVideo/types'
import { FIRST_MAP_TIMEOUT_MS, SETTLE_MS } from '@/lib/trailStory/playerController'
import { useTrailStoryPlayer } from './useTrailStoryPlayer'

const size = {
  width: 100,
  height: 200,
}

function setup(disabled = false, mapReady = true) {
  const map = { ready: mapReady }
  const drawFrame = vi.fn<VideoFrameRenderer['drawFrame']>((ctx) => {
    if (map.ready) {
      ctx.drawImage(document.createElement('canvas'), 0, 0, 100, 200, 0, 0, size.width, size.height)
    }
  })
  const renderer: VideoFrameRenderer = {
    durationMs: 1000,
    drawFrame,
  }
  const canvas = document.createElement('canvas')
  vi.spyOn(canvas, 'getContext').mockReturnValue({
    save: vi.fn(),
    scale: vi.fn(),
    restore: vi.fn(),
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D as never)
  const hook = renderHook(props => useTrailStoryPlayer({
    canvas,
    renderer,
    size,
    scale: 1,
    disabled: props.disabled,
  }), { initialProps: { disabled } })
  const advance = (ms: number) => act(() => {
    vi.advanceTimersByTime(ms)
  })
  const lastDrawn = () => drawFrame.mock.lastCall?.[1] as number
  return {
    ...hook,
    drawFrame,
    map,
    advance,
    lastDrawn,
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
    const { result, lastDrawn } = setup()
    const listener = vi.fn()
    result.current.subscribeTime(listener)
    act(() => result.current.seek(400))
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
    const { result, advance, drawFrame } = setup()
    act(() => result.current.seek(400))
    drawFrame.mockClear()
    advance(1000)
    expect(drawFrame.mock.calls.length).toBeGreaterThan(5)
    advance(SETTLE_MS)
    drawFrame.mockClear()
    advance(1000)
    expect(drawFrame).not.toHaveBeenCalled()
  })

  it('keeps retrying until the map first appears, then settles from there', () => {
    const { result, advance, drawFrame, map } = setup(false, false)
    act(() => result.current.seek(400))
    advance(SETTLE_MS * 3)
    drawFrame.mockClear()
    advance(1000)
    expect(drawFrame).toHaveBeenCalled()

    map.ready = true
    advance(SETTLE_MS - 1000)
    drawFrame.mockClear()
    advance(500)
    expect(drawFrame).toHaveBeenCalled()
    advance(2000)
    drawFrame.mockClear()
    advance(1000)
    expect(drawFrame).not.toHaveBeenCalled()
  })

  it('gives up when the map never appears', () => {
    const { result, advance, drawFrame } = setup(false, false)
    act(() => result.current.seek(400))
    advance(FIRST_MAP_TIMEOUT_MS + 1000)
    drawFrame.mockClear()
    advance(1000)
    expect(drawFrame).not.toHaveBeenCalled()
  })

  it('does not draw while disabled or while the tab is hidden', () => {
    const disabledRun = setup(true)
    act(() => disabledRun.result.current.play())
    disabledRun.advance(500)
    expect(disabledRun.drawFrame).not.toHaveBeenCalled()

    const { result, advance, drawFrame } = setup()
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    act(() => {
      result.current.play()
      document.dispatchEvent(new Event('visibilitychange'))
    })
    drawFrame.mockClear()
    advance(500)
    expect(drawFrame).not.toHaveBeenCalled()
    hidden.mockReturnValue(false)
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    advance(100)
    expect(drawFrame).toHaveBeenCalled()
  })
})
