import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { VideoFrameRenderer, VideoTemplate } from './types'

const mocks = vi.hoisted(() => ({
  add: vi.fn<(t: number, d: number) => Promise<void>>(),
  start: vi.fn(),
  finalize: vi.fn(),
  cancel: vi.fn(),
  canEncodeVideo: vi.fn(),
  buffer: new ArrayBuffer(8) as ArrayBuffer | null,
}))

vi.mock('mediabunny', () => ({
  Quality: class {
    constructor(public options: unknown) {} 
  },
  BufferTarget: class {
    get buffer() {
      return mocks.buffer 
    } 
  },
  Mp4OutputFormat: class {
    constructor(public options: unknown) {} 
  },
  CanvasSource: class {
    add = mocks.add 
  },
  Output: class {
    addVideoTrack = vi.fn()
    start = mocks.start
    finalize = mocks.finalize
    cancel = mocks.cancel
  },
  canEncodeVideo: mocks.canEncodeVideo,
}))

const { checkShareVideoCapability, encodeShareVideo, getShareVideoFileName } = await import('./encode')

const template = {
  id: 'routeReveal',
  size: {
    width: 4,
    height: 4 
  },
  fps: 10,
} as unknown as VideoTemplate

function makeRenderer(durationMs = 1000) {
  const drawFrame = vi.fn()
  return {
    renderer: {
      durationMs,
      drawFrame 
    } as VideoFrameRenderer,
    drawFrame 
  }
}

beforeEach(() => {
  mocks.add.mockReset().mockResolvedValue(undefined)
  mocks.start.mockReset().mockResolvedValue(undefined)
  mocks.finalize.mockReset().mockResolvedValue(undefined)
  mocks.cancel.mockReset().mockResolvedValue(undefined)
  mocks.canEncodeVideo.mockReset().mockResolvedValue(true)
  mocks.buffer = new ArrayBuffer(8)
  vi.stubGlobal('OffscreenCanvas', class {
    constructor(public width: number, public height: number) {}
    getContext() {
      return {} 
    }
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('encodeShareVideo', () => {
  it('draws and adds every frame with exact timestamps', async () => {
    const { renderer, drawFrame } = makeRenderer()
    const blob = await encodeShareVideo({
      template,
      renderer 
    })

    expect(drawFrame).toHaveBeenCalledTimes(11)
    expect(drawFrame.mock.calls[0][1]).toBe(0)
    expect(drawFrame.mock.calls[5][1]).toBe(500)
    expect(drawFrame.mock.calls[10][1]).toBe(1000)
    expect(mocks.add).toHaveBeenCalledTimes(11)
    expect(mocks.add.mock.calls[3]).toEqual([3 / 10, 1 / 10])
    expect(mocks.add.mock.calls[10][0]).toBe(1)
    expect(mocks.finalize).toHaveBeenCalledTimes(1)
    expect(blob.type).toBe('video/mp4')
  })

  it('awaits prepareFrame before drawing each frame', async () => {
    const order: string[] = []
    let release: () => void = () => undefined
    const { renderer, drawFrame } = makeRenderer(200)
    drawFrame.mockImplementation((_ctx: unknown, tMs: number) => order.push(`draw ${tMs}`))
    renderer.prepareFrame = vi.fn(async (tMs: number) => {
      order.push(`prepare ${tMs}`)
      if (tMs === 100) {
        await new Promise<void>((resolve) => {
          release = resolve
        })
      }
    })

    const encoding = encodeShareVideo({
      template,
      renderer 
    })
    await vi.waitFor(() => expect(order).toContain('prepare 100'))
    // Frame 1 is still being prepared: it must not have been drawn yet.
    expect(order).toEqual(['prepare 0', 'draw 0', 'prepare 100'])
    release()
    await encoding
    expect(order).toEqual(['prepare 0', 'draw 0', 'prepare 100', 'draw 100', 'prepare 200', 'draw 200'])
  })

  it('aborts without drawing when cancelled during prepareFrame', async () => {
    const controller = new AbortController()
    const { renderer, drawFrame } = makeRenderer()
    renderer.prepareFrame = vi.fn(async () => {
      controller.abort()
    })

    await expect(encodeShareVideo({
      template,
      renderer,
      signal: controller.signal 
    })).rejects.toMatchObject({ name: 'AbortError' })
    expect(drawFrame).not.toHaveBeenCalled()
    expect(mocks.cancel).toHaveBeenCalledTimes(1)
  })

  it('stops at once when cancelled while prepareFrame is still loading', async () => {
    const controller = new AbortController()
    const { renderer, drawFrame } = makeRenderer()
    renderer.prepareFrame = vi.fn(() => new Promise<void>(() => undefined))

    const encoding = encodeShareVideo({
      template,
      renderer,
      signal: controller.signal,
    })
    await vi.waitFor(() => expect(renderer.prepareFrame).toHaveBeenCalled())
    controller.abort()
    await expect(encoding).rejects.toMatchObject({ name: 'AbortError' })
    expect(drawFrame).not.toHaveBeenCalled()
  })

  it('draws the full-size frame and scales it down for a smaller output', async () => {
    const sizes: string[] = []
    const drawImage = vi.fn()
    vi.stubGlobal('OffscreenCanvas', class {
      constructor(public width: number, public height: number) {
        sizes.push(`${width}x${height}`)
      }

      getContext() {
        return { drawImage }
      }
    })
    const { renderer } = makeRenderer(200)
    await encodeShareVideo({
      template: {
        ...template,
        outputSize: {
          width: 2,
          height: 2,
        },
      },
      renderer,
    })

    expect(sizes).toEqual(['2x2', '4x4'])
    expect(drawImage).toHaveBeenCalledTimes(3)
    expect(drawImage.mock.calls[0].slice(1)).toEqual([0, 0, 2, 2])
  })

  it('derives the frame count from the renderer duration', async () => {
    const { renderer, drawFrame } = makeRenderer(2500)
    await encodeShareVideo({
      template,
      renderer 
    })

    expect(drawFrame).toHaveBeenCalledTimes(26)
    expect(drawFrame.mock.calls[25][1]).toBe(2500)
    expect(mocks.add).toHaveBeenCalledTimes(26)
  })

  it('reports progress up to 1', async () => {
    const onProgress = vi.fn()
    await encodeShareVideo({
      template,
      renderer: makeRenderer().renderer,
      onProgress 
    })

    expect(onProgress).toHaveBeenCalledTimes(11)
    expect(onProgress.mock.calls[0][0]).toBeCloseTo(1 / 11)
    expect(onProgress.mock.calls[10][0]).toBe(1)
  })

  it('cancels the output and rejects with AbortError when aborted mid-way', async () => {
    const controller = new AbortController()
    mocks.add.mockImplementation(async () => {
      if (mocks.add.mock.calls.length === 3) {
        controller.abort()
      }
    })

    await expect(
      encodeShareVideo({
        template,
        renderer: makeRenderer().renderer,
        signal: controller.signal 
      }),
    ).rejects.toMatchObject({ name: 'AbortError' })
    expect(mocks.add).toHaveBeenCalledTimes(3)
    expect(mocks.cancel).toHaveBeenCalledTimes(1)
    expect(mocks.finalize).not.toHaveBeenCalled()
  })

  it('cancels the output and rethrows when add fails', async () => {
    const failure = new Error('encoder broke')
    mocks.add.mockRejectedValueOnce(failure)

    await expect(encodeShareVideo({
      template,
      renderer: makeRenderer().renderer 
    })).rejects.toBe(failure)
    expect(mocks.cancel).toHaveBeenCalledTimes(1)
  })
})

describe('checkShareVideoCapability', () => {
  const size = {
    width: 4,
    height: 4,
  }

  afterEach(() => {
    mocks.canEncodeVideo.mockReset()
  })

  it('reports insecure-context before checking WebCodecs', async () => {
    vi.stubGlobal('isSecureContext', false)
    vi.stubGlobal('VideoEncoder', undefined)
    expect(await checkShareVideoCapability(size, 10)).toBe('insecure-context')
    expect(mocks.canEncodeVideo).not.toHaveBeenCalled()
  })

  it('reports no-webcodecs without VideoEncoder', async () => {
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('VideoEncoder', undefined)
    expect(await checkShareVideoCapability(size, 10)).toBe('no-webcodecs')
    expect(mocks.canEncodeVideo).not.toHaveBeenCalled()
  })

  it('reports supported when canEncodeVideo accepts avc', async () => {
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('VideoEncoder', class {})
    mocks.canEncodeVideo.mockResolvedValue(true)
    expect(await checkShareVideoCapability(size, 10)).toBe('supported')
    expect(mocks.canEncodeVideo).toHaveBeenCalledWith('avc', expect.objectContaining({
      width: 4,
      height: 4,
      frameRate: 10,
    }))
  })

  it('reports config-unsupported when canEncodeVideo rejects the config', async () => {
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('VideoEncoder', class {})
    mocks.canEncodeVideo.mockResolvedValue(false)
    expect(await checkShareVideoCapability(size, 10)).toBe('config-unsupported')
  })

  it('reports config-unsupported and warns when the check throws', async () => {
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('VideoEncoder', class {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    mocks.canEncodeVideo.mockRejectedValueOnce(new Error('boom'))
    expect(await checkShareVideoCapability(size, 10)).toBe('config-unsupported')
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })
})

describe('getShareVideoFileName', () => {
  it('builds a safe .mp4 name', () => {
    expect(getShareVideoFileName('Mt. Yu/Shan: 1?', 'routeReveal')).toBe('Mt. Yu_Shan_ 1_-routeReveal.mp4')
  })

  it('falls back when the name is empty', () => {
    expect(getShareVideoFileName(null, 'routeReveal')).toBe('activity-routeReveal.mp4')
    expect(getShareVideoFileName('  ', 'routeReveal')).toBe('activity-routeReveal.mp4')
  })
})
