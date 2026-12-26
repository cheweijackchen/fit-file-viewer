import * as fflate from 'fflate'
import { describe, expect, it } from 'vitest'
import { MAX_FILE_SIZE_IN_BYTES } from '@/constants/fitData'
import { extractFitFromZip, ZipEntryTooLargeError, ZipNoFitFileError, ZipUnreadableError } from './extractFitFromZip'

const bytes = (...values: number[]) => new Uint8Array(values)

/** Overwrites the uncompressed-size field in both the central directory and local headers. */
function forgeOriginalSize(zip: Uint8Array, size: number): Uint8Array {
  const out = zip.slice()
  const view = new DataView(out.buffer)
  for (let i = 0; i <= out.length - 4; i++) {
    const sig = view.getUint32(i, true)
    if (sig === 0x02014b50) {
      view.setUint32(i + 24, size, true)
    }
    if (sig === 0x04034b50) {
      view.setUint32(i + 22, size, true)
    }
  }
  return out
}

/** Raw DEFLATE: one fixed-Huffman block, literal 0 then `pairs` x (length 258, distance 1) = 258 zero bytes each. */
function buildCopyBombDeflate(pairs: number): Uint8Array {
  const out: number[] = []
  let acc = 0
  let nbits = 0
  const writeBits = (value: number, count: number, msbFirst: boolean) => {
    for (let i = 0; i < count; i++) {
      const bit = msbFirst ? (value >> (count - 1 - i)) & 1 : (value >> i) & 1
      acc |= bit << nbits
      if (++nbits === 8) {
        out.push(acc)
        acc = 0
        nbits = 0
      }
    }
  }
  writeBits(1, 1, false) // BFINAL
  writeBits(1, 2, false) // BTYPE = fixed Huffman
  writeBits(0b00110000, 8, true) // literal 0
  for (let i = 0; i < pairs; i++) {
    writeBits(0b11000101, 8, true) // length symbol 285 = 258, no extra bits
    writeBits(0, 5, true) // distance symbol 0 = 1
  }
  writeBits(0, 7, true) // end of block
  if (nbits > 0) {
    out.push(acc)
  }
  return new Uint8Array(out)
}

/** Builds a one-entry zip by hand so the declared sizes can be forged freely (CRC is not checked by fflate). */
function buildZip(name: string, compressed: Uint8Array, declaredSize: number): Uint8Array {
  const nameBytes = new TextEncoder().encode(name)
  const local = new Uint8Array(30 + nameBytes.length)
  const lv = new DataView(local.buffer)
  lv.setUint32(0, 0x04034b50, true)
  lv.setUint16(4, 20, true)
  lv.setUint16(8, 8, true)
  lv.setUint32(18, compressed.length, true)
  lv.setUint32(22, declaredSize, true)
  lv.setUint16(26, nameBytes.length, true)
  local.set(nameBytes, 30)

  const central = new Uint8Array(46 + nameBytes.length)
  const cv = new DataView(central.buffer)
  cv.setUint32(0, 0x02014b50, true)
  cv.setUint16(4, 20, true)
  cv.setUint16(6, 20, true)
  cv.setUint16(10, 8, true)
  cv.setUint32(20, compressed.length, true)
  cv.setUint32(24, declaredSize, true)
  cv.setUint16(28, nameBytes.length, true)
  central.set(nameBytes, 46)

  const eocd = new Uint8Array(22)
  const ev = new DataView(eocd.buffer)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(8, 1, true)
  ev.setUint16(10, 1, true)
  ev.setUint32(12, central.length, true)
  ev.setUint32(16, local.length + compressed.length, true)

  const zip = new Uint8Array(local.length + compressed.length + central.length + eocd.length)
  zip.set(local, 0)
  zip.set(compressed, local.length)
  zip.set(central, local.length + compressed.length)
  zip.set(eocd, local.length + compressed.length + central.length)
  return zip
}

describe('extractFitFromZip', () => {
  it('rejects a high-ratio copy bomb whose declared size is forged small, within a time budget', () => {
    // ~64 MB of zeros from ~400 KB of input, declared as 1000 bytes.
    const zip = buildZip('bomb.fit', buildCopyBombDeflate(250_000), 1000)
    const start = performance.now()
    expect(() => extractFitFromZip(zip)).toThrow(ZipEntryTooLargeError)
    expect(performance.now() - start).toBeLessThan(1000)
  })

  it('rejects an entry that inflates far past the limit when produced by a regular deflater', () => {
    const zeros = new Uint8Array(200 * 1024 * 1024)
    const zip = forgeOriginalSize(fflate.zipSync({ 'zeros.fit': zeros }, { level: 1 }), 1000)
    const start = performance.now()
    expect(() => extractFitFromZip(zip)).toThrow(ZipEntryTooLargeError)
    expect(performance.now() - start).toBeLessThan(1000)
  })

  it('extracts an entry stored with a data descriptor (streamed zip)', () => {
    const payload = new Uint8Array(5000).map((_, i) => (i * 31) % 251)
    const chunks: Uint8Array[] = []
    const zipper = new fflate.Zip((err, chunk) => {
      if (err) {
        throw err
      }
      chunks.push(chunk)
    })
    const entry = new fflate.ZipDeflate('stream/ride.fit', { level: 6 })
    zipper.add(entry)
    entry.push(payload.subarray(0, 2000), false)
    entry.push(payload.subarray(2000), true)
    zipper.end()
    const zip = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0))
    let offset = 0
    for (const c of chunks) {
      zip.set(c, offset)
      offset += c.length
    }
    const result = extractFitFromZip(zip)
    expect(result.fileName).toBe('ride.fit')
    expect(Array.from(result.data)).toEqual(Array.from(payload))
  })

  it('throws ZipUnreadableError when the declared size does not match the actual output', () => {
    const payload = new Uint8Array(1000).map((_, i) => i % 7)
    const forged = forgeOriginalSize(fflate.zipSync({ 'a.fit': payload }, { level: 6 }), 10)
    expect(() => extractFitFromZip(forged)).toThrow(ZipUnreadableError)
  })

  it.each([
    ['with a declared size', false],
    ['with a data descriptor', true],
  ])('stops reading junk after the final deflate block (%s)', (_, descriptor) => {
    // One empty final block, then padding up to the upload limit that never produces output.
    const compressed = new Uint8Array(MAX_FILE_SIZE_IN_BYTES - 1024)
    compressed.set([3, 0])
    const zip = buildZip('junk.fit', compressed, 1000)
    if (descriptor) {
      const view = new DataView(zip.buffer)
      view.setUint16(6, 8, true)
      view.setUint32(18, 0, true)
      view.setUint32(22, 0, true)
    }
    const start = performance.now()
    expect(() => extractFitFromZip(zip)).toThrow(expect.objectContaining({
      name: 'ZipUnreadableError',
      cause: expect.objectContaining({ message: expect.stringContaining('stopped producing output') }),
    }))
    expect(performance.now() - start).toBeLessThan(1000)
  })

  it('extracts an incompressible entry of exactly the size limit', () => {
    let seed = 1
    const payload = new Uint8Array(MAX_FILE_SIZE_IN_BYTES).map(() => {
      seed = (seed * 48271) % 2147483647
      return seed >> 8
    })
    const zip = fflate.zipSync({
      'readme.txt': payload.subarray(0, 2 * 1024 * 1024),
      'big.fit': payload,
    }, { level: 1 })
    const { data } = extractFitFromZip(zip)
    expect(data).toHaveLength(MAX_FILE_SIZE_IN_BYTES)
    expect(data[data.length - 1]).toBe(payload[payload.length - 1])
  })

  it('extracts the .fit content and file name', () => {
    const zip = fflate.zipSync({ 'activity.fit': bytes(1, 2, 3, 4) })
    const result = extractFitFromZip(zip)
    expect(result.fileName).toBe('activity.fit')
    expect(Array.from(result.data)).toEqual([1, 2, 3, 4])
  })

  it('skips __MACOSX and ._ files and returns the real .fit', () => {
    const zip = fflate.zipSync({
      '__MACOSX/._x.fit': bytes(9, 9),
      '._y.fit': bytes(8, 8),
      'dir/x.fit': bytes(5, 6, 7)
    })
    const result = extractFitFromZip(zip)
    expect(result.fileName).toBe('x.fit')
    expect(Array.from(result.data)).toEqual([5, 6, 7])
  })

  it('accepts an uppercase .FIT extension', () => {
    const result = extractFitFromZip(fflate.zipSync({ 'RIDE.FIT': bytes(1) }))
    expect(result.fileName).toBe('RIDE.FIT')
  })

  it('throws ZipNoFitFileError when there is no .fit entry', () => {
    const zip = fflate.zipSync({
      'readme.txt': bytes(1),
      'a.gpx': bytes(2) 
    })
    expect(() => extractFitFromZip(zip)).toThrow(ZipNoFitFileError)
  })

  it('rejects an over-limit declared size without inflating', () => {
    // Genuinely oversized entry (zeros compress well, within fflate's own ratio check).
    const zip = fflate.zipSync({ 'big.fit': new Uint8Array(MAX_FILE_SIZE_IN_BYTES + 1) }, { level: 6 })
    // Corrupt the start of the deflate stream (30-byte local header + name): inflating would
    // throw a different error, so ZipEntryTooLargeError proves nothing was inflated.
    const dataStart = 30 + 'big.fit'.length
    zip.fill(0xff, dataStart, dataStart + 4)
    expect(() => extractFitFromZip(zip)).toThrow(ZipEntryTooLargeError)
  })

  it('never outputs more than the declared size when the declared size is forged smaller', () => {
    const payload = new Uint8Array(1000).map((_, i) => i % 7)
    const forged = forgeOriginalSize(fflate.zipSync({ 'a.fit': payload }, { level: 6 }), 10)
    let length: number | undefined
    try {
      length = extractFitFromZip(forged).data.length
    } catch {
      // Rejecting the mismatch outright is also acceptable; the output is never unbounded.
    }
    expect(length === undefined || length <= 10).toBe(true)
  })

  it('throws on corrupt bytes', () => {
    expect(() => extractFitFromZip(bytes(1, 2, 3, 4, 5, 6, 7, 8))).toThrow(ZipUnreadableError)
  })

  it('takes only the first .fit when there are several', () => {
    const zip = fflate.zipSync({
      'a.fit': bytes(1),
      'b.fit': bytes(2) 
    })
    const result = extractFitFromZip(zip)
    expect(result.fileName).toBe('a.fit')
    expect(Array.from(result.data)).toEqual([1])
  })
})
