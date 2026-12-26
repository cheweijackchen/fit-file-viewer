import { describe, expect, it } from 'vitest'
import { isPhotoTooLarge, MAX_PHOTO_PIXELS, readImageSize } from './imageSize'

const ascii = (text: string) => [...text].map(c => c.charCodeAt(0))
const be16 = (v: number) => [(v >> 8) & 255, v & 255]
const be32 = (v: number) => [...be16(v >>> 16), ...be16(v & 0xffff)]
const le16 = (v: number) => [v & 255, (v >> 8) & 255]
const le24 = (v: number) => [...le16(v), (v >> 16) & 255]
const le32 = (v: number) => [...le16(v), ...le16(v >>> 16)]
const bytes = (...parts: number[][]) => new Uint8Array(parts.flat())

const png = (w: number, h: number) => bytes([0x89], ascii('PNG\r\n\x1a\n'), be32(13), ascii('IHDR'), be32(w), be32(h), [8, 2, 0, 0, 0])
const segment = (marker: number, body: number[]) => [0xff, marker, ...be16(body.length + 2), ...body]
const sof = (marker: number, w: number, h: number) => segment(marker, [8, ...be16(h), ...be16(w), 3])
const jpeg = (...segments: number[][]) => bytes([0xff, 0xd8], ...segments)
const webp = (type: string, body: number[]) => bytes(ascii('RIFF'), le32(body.length + 12), ascii('WEBP'), ascii(type), le32(body.length), body)

const size = (width: number, height: number) => ({
  width,
  height,
})

describe('readImageSize', () => {
  it('reads PNG, GIF and BMP headers', () => {
    expect(readImageSize(png(12000, 9000))).toEqual(size(12000, 9000))
    expect(readImageSize(bytes(ascii('GIF89a'), le16(640), le16(480)))).toEqual(size(640, 480))
    expect(readImageSize(bytes(ascii('BM'), le32(0), le32(0), le32(54), le32(40), le32(800), le32(-600 >>> 0)))).toEqual(size(800, 600))
  })

  it('reads the frame of a JPEG behind large segments, fill bytes and stray bytes', () => {
    const exif = segment(0xe1, new Array<number>(60000).fill(0))
    expect(readImageSize(jpeg(exif, exif, sof(0xc0, 8064, 6048)))).toEqual(size(8064, 6048))
    expect(readImageSize(jpeg(segment(0xc4, [0, 1]), [0xff, 0xff], sof(0xc2, 100, 50)))).toEqual(size(100, 50))
    expect(readImageSize(jpeg(segment(0xe0, [1]), [0x12, 0x34], sof(0xc0, 30, 20)))).toEqual(size(30, 20))
  })

  it('reads the three WebP forms', () => {
    expect(readImageSize(webp('VP8X', [0, 0, 0, 0, ...le24(11999), ...le24(8999)]))).toEqual(size(12000, 9000))
    expect(readImageSize(webp('VP8 ', [0, 0, 0, 0x9d, 0x01, 0x2a, ...le16(4000), ...le16(3000)]))).toEqual(size(4000, 3000))
    expect(readImageSize(webp('VP8L', [0x2f, ...le32((4000 - 1) | ((3000 - 1) << 14))]))).toEqual(size(4000, 3000))
  })

  it.each([
    ['nothing', bytes()],
    ['another format', bytes(ascii('\0\0\0 ftypheic'), new Array<number>(20).fill(0))],
    ['a truncated PNG', png(100, 100).slice(0, 20)],
    ['a PNG without IHDR first', bytes([0x89], ascii('PNG\r\n\x1a\n'), be32(13), ascii('tEXt'), be32(1), be32(1))],
    ['a truncated JPEG frame', jpeg(sof(0xc0, 10, 10)).slice(0, 8)],
    ['a JPEG segment longer than the file', jpeg([0xff, 0xe1, 0xff, 0xff, 0, 0])],
    ['a JPEG segment length below 2', jpeg([0xff, 0xe1, 0, 0], sof(0xc0, 10, 10))],
    ['a JPEG with no frame before the scan', jpeg(segment(0xda, [0]), sof(0xc0, 10, 10))],
    ['a JPEG of only fill bytes', jpeg(new Array<number>(1000).fill(0xff))],
    ['a truncated WebP', webp('VP8X', [0, 0, 0, 0, 1, 0])],
    ['an unknown WebP chunk', webp('ABCD', new Array<number>(20).fill(1))],
    ['a WebP with a bad start code', webp('VP8 ', new Array<number>(10).fill(1))],
    ['a zero width', png(0, 10)],
  ])('gives up on %s', (_name, data) => {
    expect(readImageSize(data)).toBeNull()
  })
})

describe('isPhotoTooLarge', () => {
  it.each([[8064, 6048], [8192, 6144], [12032, 9024]])('takes a %i x %i phone photo', (w, h) => {
    expect(isPhotoTooLarge(png(w, h))).toBe(false)
  })

  it('refuses more pixels than the limit', () => {
    expect(isPhotoTooLarge(png(12000, 12000))).toBe(true)
    expect(isPhotoTooLarge(png(MAX_PHOTO_PIXELS + 1, 1))).toBe(true)
    expect(isPhotoTooLarge(png(0xffffffff, 0xffffffff))).toBe(true)
  })

  it('lets a format it cannot read through', () => {
    expect(isPhotoTooLarge(bytes(ascii('????')))).toBe(false)
  })
})
