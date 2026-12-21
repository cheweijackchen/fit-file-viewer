import { describe, expect, it, vi } from 'vitest'
import { canShareFileType } from './canShareFileType'

describe('canShareFileType', () => {
  it('is false without a navigator or without the Web Share API', () => {
    expect(canShareFileType(undefined, 'image/png')).toBe(false)
    expect(canShareFileType({}, 'image/png')).toBe(false)
    expect(canShareFileType({ share: vi.fn() }, 'image/png')).toBe(false)
  })

  it('probes with a file of the requested MIME type', () => {
    const canShare = vi.fn(() => true)
    expect(canShareFileType({
      share: vi.fn(),
      canShare 
    }, 'video/mp4')).toBe(true)
    const probe = (canShare.mock.calls as unknown as [{ files: File[]; }][])[0]![0].files[0]!
    expect(probe.type).toBe('video/mp4')
    expect(probe.name).toBe('probe.mp4')
  })

  it('follows the browser answer per type', () => {
    const nav = {
      share: vi.fn(),
      canShare: (data?: ShareData) => data?.files?.[0]?.type === 'image/png' 
    }
    expect(canShareFileType(nav, 'image/png')).toBe(true)
    expect(canShareFileType(nav, 'video/mp4')).toBe(false)
  })

  it('is false when canShare throws', () => {
    expect(canShareFileType({
      share: vi.fn(),
      canShare: () => {
        throw new TypeError('x') 
      } 
    }, 'video/mp4')).toBe(false)
  })
})
