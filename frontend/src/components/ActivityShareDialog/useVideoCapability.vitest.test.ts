import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { VideoTemplate } from '@/lib/shareVideo/types'
import { useVideoCapability } from './useVideoCapability'

const canEncodeShareVideo = vi.fn<(size: { width: number; height: number; }, fps: number) => Promise<boolean>>()

vi.mock('@/lib/shareVideo/encode', () => ({
  canEncodeShareVideo: (size: { width: number; height: number; }, fps: number) => canEncodeShareVideo(size, fps),
}))

function fakeTemplate(id: string, width = 1080, height = 1920, fps = 30): VideoTemplate {
  return {
    id,
    size: {
      width,
      height,
    },
    fps,
  } as unknown as VideoTemplate
}

describe('useVideoCapability', () => {
  beforeEach(() => {
    canEncodeShareVideo.mockReset()
    canEncodeShareVideo.mockResolvedValue(true)
  })

  it('is null while the first check runs, then reports support', async () => {
    const { result } = renderHook(() => useVideoCapability(fakeTemplate('a')))
    expect(result.current).toBeNull()
    await waitFor(() => expect(result.current).toBe(true))
  })

  it('keeps the answer when switching to a template with the same encoding config', async () => {
    // Regression: a null result during a re-check unmounted the video editor and dropped the
    // user's background photo and other settings whenever the template changed.
    const { result, rerender } = renderHook(({ template }) => useVideoCapability(template), {
      initialProps: { template: fakeTemplate('a') },
    })
    await waitFor(() => expect(result.current).toBe(true))

    rerender({ template: fakeTemplate('b') })

    expect(result.current).toBe(true)
    expect(canEncodeShareVideo).toHaveBeenCalledTimes(1)
  })

  it('checks again when the encoding config differs', async () => {
    const { result, rerender } = renderHook(({ template }) => useVideoCapability(template), {
      initialProps: { template: fakeTemplate('a') },
    })
    await waitFor(() => expect(result.current).toBe(true))

    canEncodeShareVideo.mockResolvedValue(false)
    rerender({ template: fakeTemplate('b', 1920, 1080) })

    await waitFor(() => expect(result.current).toBe(false))
    expect(canEncodeShareVideo).toHaveBeenCalledTimes(2)
  })

  it('is null without a template', () => {
    const { result } = renderHook(() => useVideoCapability(null))
    expect(result.current).toBeNull()
  })
})
