import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { VideoFrameRenderer } from '@/lib/shareVideo/types'
import { useVideoPreload } from './useVideoPreload'

const SIZE = {
  width: 540,
  height: 960 
}

type Preload = NonNullable<VideoFrameRenderer['preload']>

function rendererWith(preload?: Preload): VideoFrameRenderer {
  return {
    durationMs: 1000,
    drawFrame: () => undefined,
    preload,
  }
}

describe('useVideoPreload', () => {
  it('is never loading for a renderer without preload', () => {
    const { result } = renderHook(() => useVideoPreload({
      renderer: rendererWith(),
      size: SIZE 
    }))
    expect(result.current).toEqual({
      loading: false,
      progress: 1,
      failed: false,
    })
  })

  it('reports progress, then finishes', async () => {
    let finish: () => void = () => undefined
    let report: (ratio: number) => void = () => undefined
    const renderer = rendererWith(({ onProgress }) => {
      report = onProgress
      return new Promise<void>((resolve) => {
        finish = resolve
      })
    })
    const { result } = renderHook(() => useVideoPreload({
      renderer,
      size: SIZE 
    }))
    expect(result.current.loading).toBe(true)
    act(() => report(0.4))
    expect(result.current).toEqual({
      loading: true,
      progress: 0.4,
      failed: false,
    })
    await act(async () => {
      finish()
    })
    expect(result.current).toEqual({
      loading: false,
      progress: 1,
      failed: false,
    })
  })

  it('aborts the running preload when the renderer changes or the hook unmounts', () => {
    const signals: AbortSignal[] = []
    const make = () => rendererWith(({ signal }) => {
      signals.push(signal)
      return new Promise<void>(() => undefined)
    })
    const first = make()
    const second = make()
    const { rerender, unmount } = renderHook(({ renderer }) => useVideoPreload({
      renderer,
      size: SIZE 
    }), { initialProps: { renderer: first } })
    rerender({ renderer: second })
    expect(signals[0].aborted).toBe(true)
    expect(signals[1].aborted).toBe(false)
    unmount()
    expect(signals[1].aborted).toBe(true)
  })

  it('does not preload while disabled', () => {
    const preload = vi.fn<Preload>(() => new Promise<void>(() => undefined))
    const { result } = renderHook(() => useVideoPreload({
      renderer: rendererWith(preload),
      size: SIZE,
      enabled: false,
    }))
    expect(preload).not.toHaveBeenCalled()
    expect(result.current.loading).toBe(false)
  })

  it('plays anyway when the preload fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const renderer = rendererWith(() => Promise.reject(new Error('tiles down')))
    const { result } = renderHook(() => useVideoPreload({
      renderer,
      size: SIZE 
    }))
    await act(async () => {
      await Promise.resolve()
    })
    expect(result.current.loading).toBe(false)
    expect(result.current.failed).toBe(true)
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })
})
