/**
 * Pixel size of an image read from its header, so that a photo can be refused before it is decoded: a few KB of PNG
 * can unfold into hundreds of MB of bitmap.
 */

/** Room for the 108 MP (12032 x 9024) photos of current phones, about 440 MB while decoding. */
export const MAX_PHOTO_PIXELS = 110_000_000
/** Above what a 100+ MP JPEG takes. */
export const MAX_PHOTO_BYTES = 60 * 1024 * 1024

export interface ImageSize {
  width: number;
  height: number;
}

type Reader = (view: DataView) => ImageSize | null

const matches = (view: DataView, offset: number, signature: string) => (
  view.byteLength >= offset + signature.length
  && Array.from(signature).every((char, i) => view.getUint8(offset + i) === char.charCodeAt(0))
)

const uint24 = (view: DataView, offset: number) => view.getUint16(offset, true) + (view.getUint8(offset + 2) * 0x10000)

const readPng: Reader = view => (
  view.byteLength >= 24 && matches(view, 12, 'IHDR')
    ? {
      width: view.getUint32(16),
      height: view.getUint32(20),
    }
    : null
)

const readGif: Reader = view => (
  view.byteLength >= 10
    ? {
      width: view.getUint16(6, true),
      height: view.getUint16(8, true),
    }
    : null
)

/** Only the common 40+ byte info header; a negative height means the rows are stored top down. */
const readBmp: Reader = view => (
  view.byteLength >= 26 && view.getUint32(14, true) >= 40
    ? {
      width: Math.abs(view.getInt32(18, true)),
      height: Math.abs(view.getInt32(22, true)),
    }
    : null
)

const readWebp: Reader = (view) => {
  if (view.byteLength >= 30 && matches(view, 12, 'VP8X')) {
    return {
      width: uint24(view, 24) + 1,
      height: uint24(view, 27) + 1,
    }
  }
  if (view.byteLength >= 30 && matches(view, 12, 'VP8 ') && matches(view, 23, '\x9d\x01\x2a')) {
    return {
      width: view.getUint16(26, true) & 0x3fff,
      height: view.getUint16(28, true) & 0x3fff,
    }
  }
  if (view.byteLength >= 25 && matches(view, 12, 'VP8L') && view.getUint8(20) === 0x2f) {
    const bits = view.getUint32(21, true)
    return {
      width: (bits & 0x3fff) + 1,
      height: ((bits >>> 14) & 0x3fff) + 1,
    }
  }
  return null
}

/** Start-of-frame markers; C4, C8 and CC in the same range are tables. */
const isFrameMarker = (marker: number) => marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)
/** Markers without a length field. */
const isBareMarker = (marker: number) => marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)
const START_OF_SCAN = 0xda
const END_OF_IMAGE = 0xd9

/** Walks the segments up to the frame header. Stray bytes between segments are skipped, as decoders do. */
const readJpeg: Reader = (view) => {
  let offset = 2
  while (offset + 1 < view.byteLength) {
    const marker = view.getUint8(offset + 1)
    if (view.getUint8(offset) !== 0xff || marker === 0xff || marker === 0x00) {
      offset += 1
    } else if (isBareMarker(marker)) {
      offset += 2
    } else if (marker === START_OF_SCAN || marker === END_OF_IMAGE || offset + 4 > view.byteLength) {
      return null
    } else if (isFrameMarker(marker)) {
      return offset + 9 <= view.byteLength
        ? {
          width: view.getUint16(offset + 7),
          height: view.getUint16(offset + 5),
        }
        : null
    } else {
      const length = view.getUint16(offset + 2)
      if (length < 2) {
        return null
      }
      offset += 2 + length
    }
  }
  return null
}

const FORMATS: readonly [(view: DataView) => boolean, Reader][] = [
  [view => matches(view, 0, '\x89PNG\r\n\x1a\n'), readPng],
  [view => matches(view, 0, '\xff\xd8'), readJpeg],
  [view => matches(view, 0, 'RIFF') && matches(view, 8, 'WEBP'), readWebp],
  [view => matches(view, 0, 'GIF8'), readGif],
  [view => matches(view, 0, 'BM'), readBmp],
]

/** Null for other formats and for headers that are damaged or cut off. */
export function readImageSize(bytes: Uint8Array): ImageSize | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const format = FORMATS.find(([is]) => is(view))
  const size = format ? format[1](view) : null
  return size && size.width > 0 && size.height > 0 ? size : null
}

/** False when the size cannot be read; the decoder then decides. */
export function isPhotoTooLarge(bytes: Uint8Array): boolean {
  const size = readImageSize(bytes)
  return size !== null && size.width * size.height > MAX_PHOTO_PIXELS
}
