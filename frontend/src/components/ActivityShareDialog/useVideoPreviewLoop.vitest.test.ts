import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPlayhead, type Playhead } from '@/lib/shareVideo/playhead'
import type { VideoFrameRenderer } from '@/lib/shareVideo/types'
import { useVideoPreviewLoop } from './useVideoPreviewLoop'

const SIZE = {
  width: 100,
  height: 200,
}
const DURATION = 1000
const FRAME_MS = 100

let frames: Map<number, FrameRequestCallback>
let now: number

/** A playhead that was played right away. */
function createStarted() {
  const playhead = createPlayhead()
  playhead.play(DURATION)
  return playhead
}

/** Runs the pending animation frames `count` times, `FRAME_MS` apart. */
function runFrames(count: number) {
  act(() => {
    for (let i = 0; i < count; i++) {
      now += FRAME_MS
      const due = [...frames.values()]
      frames.clear()
      due.forEach(callback => callback(now))
    }
  })
}

function setup(options: { playhead?: Playhead; paused?: boolean; map?: boolean; isReady?: () => boolean; } = {}) {
  const canvas = document.createElement('canvas')
  canvas.getContext = vi.fn(() => ({
    save: vi.fn(),
    scale: vi.fn(),
    restore: vi.fn(),
  })) as unknown as typeof canvas.getContext
  const drawn: number[] = []
  const makeRenderer = (): VideoFrameRenderer => ({
    durationMs: DURATION,
    drawFrame: (_, tMs) => drawn.push(tMs),
    drawThumbnail: () => drawn.push(-1),
    isReady: options.isReady,
    ...(options.map && { prepareFrame: () => Promise.resolve() }),
  })
  const canvasRef = { current: canvas }
  const view = renderHook(props => useVideoPreviewLoop(canvasRef, {
    size: SIZE,
    durationMs: DURATION,
    scale: 0.5,
    playhead: options.playhead,
    ...props,
  }), {
    initialProps: {
      renderer: makeRenderer(),
      paused: options.paused ?? false,
    },
  })
  return {
    ...view,
    drawn,
    makeRenderer,
  }
}

describe('useVideoPreviewLoop', () => {
  beforeEach(() => {
    let id = 0
    now = 0
    frames = new Map()
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frames.set(++id, callback)
      return id
    })
    vi.stubGlobal('cancelAnimationFrame', (frame: number) => frames.delete(frame))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loops without a playhead', () => {
    const { drawn } = setup()
    runFrames(14)
    expect(Math.max(...drawn)).toBe(900)
    expect(drawn.at(-1)).toBe(300)
    expect(frames.size).toBe(1)
  })

  it('stops at the end with a playhead and then rests', () => {
    const playhead = createStarted()
    const { drawn } = setup({ playhead })
    runFrames(20)
    expect(drawn.at(-1)).toBe(DURATION)
    expect(playhead.isPlaying()).toBe(false)
    expect(frames.size).toBe(0)
  })

  it('draws the position that is dragged to, and starts over from the end', () => {
    const playhead = createStarted()
    const { drawn } = setup({ playhead })
    runFrames(3)
    playhead.seek(700, DURATION)
    runFrames(1)
    expect(drawn.at(-1)).toBe(700)
    playhead.seek(DURATION, DURATION)
    runFrames(2)
    playhead.play(DURATION)
    runFrames(3)
    expect(drawn.at(-1)).toBe(200)
  })

  it('rests on the cover without asking for the map until it is played', () => {
    const playhead = createPlayhead()
    const { drawn } = setup({
      playhead,
      map: true,
      isReady: () => false,
    })
    runFrames(5)
    expect(new Set(drawn)).toEqual(new Set([-1]))
    expect(frames.size).toBe(0)
    playhead.play(DURATION)
    runFrames(1)
    // The frame that requests the map, under the cover.
    expect(drawn.slice(-2)).toEqual([0, -1])
  })

  it('shows the poster and waits at the start until the map is ready', () => {
    let ready = false
    const playhead = createStarted()
    const { drawn } = setup({
      playhead,
      isReady: () => ready,
    })
    runFrames(5)
    expect(drawn.at(-1)).toBe(-1)
    expect(playhead.getTime()).toBe(0)
    ready = true
    runFrames(3)
    expect(drawn.at(-1)).toBeGreaterThan(0)
  })

  it('keeps the position when the renderer changes', () => {
    const playhead = createStarted()
    const { drawn, rerender, makeRenderer } = setup({ playhead })
    runFrames(5)
    rerender({
      renderer: makeRenderer(),
      paused: false,
    })
    expect(drawn.at(-1)).toBe(400)
  })

  it('draws nothing more while paused from outside', () => {
    const playhead = createStarted()
    const { drawn } = setup({
      playhead,
      paused: true,
    })
    const before = drawn.length
    playhead.seek(500, DURATION)
    runFrames(5)
    expect(drawn).toHaveLength(before)
  })

  it('redraws a held map frame for a while, so late tiles show up', () => {
    const playhead = createStarted()
    const { drawn } = setup({
      playhead,
      map: true,
    })
    playhead.pause()
    runFrames(10)
    expect(drawn.length).toBeGreaterThan(5)
    runFrames(100)
    expect(frames.size).toBe(0)
  })
})
