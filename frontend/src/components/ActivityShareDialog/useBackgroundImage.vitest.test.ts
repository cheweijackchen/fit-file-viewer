import { notifications } from '@mantine/notifications'
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useBackgroundImage } from './useBackgroundImage'

vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))

const decode = vi.fn(async () => ({
  width: 100,
  height: 80,
  close: vi.fn(),
}))

/** A PNG header only; `size` overrides the file size without allocating it. */
function png(width: number, height: number, size?: number): File {
  const bytes = new Uint8Array(33)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52])
  const view = new DataView(bytes.buffer)
  view.setUint32(16, width)
  view.setUint32(20, height)
  return {
    name: 'photo.png',
    size: size ?? bytes.length,
    arrayBuffer: async () => bytes.slice().buffer,
  } as File
}

beforeEach(() => {
  vi.stubGlobal('createImageBitmap', decode)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

async function load(file: File) {
  const { result } = renderHook(() => useBackgroundImage())
  let loaded = false
  await act(async () => {
    loaded = await result.current.loadFile(file)
  })
  return loaded
}

describe('useBackgroundImage limits', () => {
  it.each([
    ['too many pixels', png(12000, 12000)],
    ['too many bytes', png(100, 80, 200 * 1024 * 1024)],
  ])('refuses %s before decoding, with the photo error', async (_name, file) => {
    expect(await load(file)).toBe(false)
    expect(decode).not.toHaveBeenCalled()
    expect(notifications.show).toHaveBeenCalledWith(expect.objectContaining({ message: 'video.errors.imageFailed' }))
  })

  it('decodes an ordinary photo', async () => {
    expect(await load(png(100, 80))).toBe(true)
    expect(decode).toHaveBeenCalledOnce()
  })
})
