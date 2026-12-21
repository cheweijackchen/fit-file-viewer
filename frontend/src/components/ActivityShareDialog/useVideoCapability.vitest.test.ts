import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ShareVideoCapability, VideoTemplate } from '@/lib/shareVideo/types'
import { useVideoCapability } from './useVideoCapability'

const checkShareVideoCapability = vi.fn<(size: { width: number; height: number; }, fps: number) => Promise<ShareVideoCapability>>()

vi.mock('@/lib/shareVideo/encode', () => ({
  checkShareVideoCapability: (size: { width: number; height: number; }, fps: number) => checkShareVideoCapability(size, fps),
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
    checkShareVideoCapability.mockReset()
    checkShareVideoCapability.mockResolvedValue('supported')
  })

  it('is null while the first check runs, then reports support', async () => {
    const { result } = renderHook(() => useVideoCapability(fakeTemplate('a')))
    expect(result.current).toBeNull()
    await waitFor(() => expect(result.current).toBe('supported'))
  })

  it('keeps the answer when switching to a template with the same encoding config', async () => {
    // Regression: a null result during a re-check unmounted the video editor and dropped the
    // user's background photo and other settings whenever the template changed.
    const { result, rerender } = renderHook(({ template }) => useVideoCapability(template), {
      initialProps: { template: fakeTemplate('a') },
    })
    await waitFor(() => expect(result.current).toBe('supported'))

    rerender({ template: fakeTemplate('b') })

    expect(result.current).toBe('supported')
    expect(checkShareVideoCapability).toHaveBeenCalledTimes(1)
  })

  it('checks again when the encoding config differs', async () => {
    const { result, rerender } = renderHook(({ template }) => useVideoCapability(template), {
      initialProps: { template: fakeTemplate('a') },
    })
    await waitFor(() => expect(result.current).toBe('supported'))

    checkShareVideoCapability.mockResolvedValue('no-webcodecs')
    rerender({ template: fakeTemplate('b', 1920, 1080) })

    await waitFor(() => expect(result.current).toBe('no-webcodecs'))
    expect(checkShareVideoCapability).toHaveBeenCalledTimes(2)
  })

  it('is null without a template', () => {
    const { result } = renderHook(() => useVideoCapability(null))
    expect(result.current).toBeNull()
  })
})
