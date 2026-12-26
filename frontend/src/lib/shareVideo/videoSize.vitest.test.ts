import { describe, expect, it } from 'vitest'
import { getShareVideoBitrate, getShareVideoFileName } from './encode'
import { FRAME_SIZES, frameUnit, getOutputSize, VIDEO_ASPECTS, VIDEO_QUALITIES } from './videoSize'

describe('video sizes', () => {
  it.each([
    ['9:16', '1080p', 1080, 1920],
    ['9:16', '720p', 720, 1280],
    ['1:1', '1080p', 1080, 1080],
    ['1:1', '720p', 720, 720],
    ['16:9', '1080p', 1920, 1080],
    ['16:9', '720p', 1280, 720],
  ] as const)('%s at %s is %i x %i', (aspect, quality, width, height) => {
    expect(getOutputSize(aspect, quality)).toEqual({
      width,
      height,
    })
  })

  it('keeps every output even and in the shape of its frame', () => {
    for (const aspect of VIDEO_ASPECTS) {
      for (const quality of VIDEO_QUALITIES) {
        const { width, height } = getOutputSize(aspect, quality)
        const frame = FRAME_SIZES[aspect]
        expect(width % 2).toBe(0)
        expect(height % 2).toBe(0)
        expect(width / height).toBeCloseTo(frame.width / frame.height, 6)
      }
      expect(Math.min(FRAME_SIZES[aspect].width, FRAME_SIZES[aspect].height)).toBe(1080)
      expect(frameUnit(FRAME_SIZES[aspect], 405)).toBe(1080 / 405)
    }
  })
})

describe('getShareVideoBitrate', () => {
  const bitrate = (aspect: typeof VIDEO_ASPECTS[number], quality: typeof VIDEO_QUALITIES[number], fps: number) => (
    getShareVideoBitrate(getOutputSize(aspect, quality), fps)
  )

  it('keeps 8 Mbps for a 9:16 1080p video, and for 16:9 which has as many pixels', () => {
    expect(bitrate('9:16', '1080p', 30)).toBe(8_000_000)
    expect(bitrate('16:9', '1080p', 30)).toBe(8_000_000)
  })

  it('falls slower than the pixel count and rises less than twice at 60 fps', () => {
    expect(bitrate('9:16', '720p', 30)).toBeGreaterThan(8_000_000 * (4 / 9))
    expect(bitrate('9:16', '720p', 30)).toBeLessThan(bitrate('1:1', '1080p', 30))
    expect(bitrate('1:1', '1080p', 30)).toBeLessThan(8_000_000)
    expect(bitrate('9:16', '1080p', 60)).toBe(12_000_000)
  })
})

describe('getShareVideoFileName', () => {
  it('can carry the output settings', () => {
    expect(getShareVideoFileName('Hike', 'flyover', '1920x1080-60fps')).toBe('Hike-flyover-1920x1080-60fps.mp4')
  })
})
