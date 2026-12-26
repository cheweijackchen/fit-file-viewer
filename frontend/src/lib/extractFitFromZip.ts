import { Unzip, UnzipInflate } from 'fflate'
import { MAX_FILE_SIZE_IN_BYTES } from '@/constants/fitData'

const FIT_EXTENSION = '.fit'

export class ZipNoFitFileError extends Error {
  constructor() {
    super('No .fit file found in archive')
    this.name = 'ZipNoFitFileError'
  }
}

export class ZipEntryTooLargeError extends Error {
  /** @param size declared size from the header, or bytes inflated so far when the stream overran the limit */
  constructor(public readonly size: number) {
    super(`Archive entry reached ${size} bytes, exceeding the ${MAX_FILE_SIZE_IN_BYTES} byte limit`)
    this.name = 'ZipEntryTooLargeError'
  }
}

/** Wraps decompressor failures (corrupt, encrypted, unsupported compression) so raw library messages never reach users. */
export class ZipUnreadableError extends Error {
  constructor(cause: unknown) {
    super('Archive could not be read', { cause })
    this.name = 'ZipUnreadableError'
  }
}

export interface ExtractedFit {
  fileName: string;
  data: Uint8Array;
}

function isCandidateName(name: string): boolean {
  if (name.endsWith('/')) {
    return false
  }
  if (!name.toLowerCase().endsWith(FIT_EXTENSION)) {
    return false
  }
  if (name.startsWith('__MACOSX/')) {
    return false
  }
  const baseName = name.slice(name.lastIndexOf('/') + 1)
  return !baseName.startsWith('._')
}

function hasZipSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 4) {
    return false
  }
  const signature = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0, true)
  return signature === 0x04034b50 || signature === 0x06054b50
}

/** Zip bytes fed to the decompressor per push; see the bound estimate below. */
const PUSH_CHUNK_SIZE = 16 * 1024

/** Entry input accepted in a row without any output. A real stream emits at least every 64 KiB. */
const MAX_STALLED_BYTES = 1024 * 1024

/**
 * Extracts the first .fit entry of a zip archive. Errors from fflate (corrupt,
 * encrypted, unsupported compression) are wrapped in ZipUnreadableError.
 *
 * Zip-bomb guard (memory AND CPU): the entry is inflated as a stream and the
 * real output is counted; the first time it passes MAX_FILE_SIZE_IN_BYTES we
 * stop feeding input and throw. Declared sizes are never trusted (they are
 * attacker-controlled), and merely capping an output buffer is NOT enough:
 * fflate keeps running a block's copy loop after a fixed buffer is full, so a
 * tiny zip can still burn tens of seconds of CPU.
 *
 * Bound per push: fflate's Inflate runs synchronously over exactly the pushed
 * chunk and emits its output once. A deflate symbol of >= 2 bits expands to at
 * most 258 bytes, so the maximum ratio is ~1032:1 and one 16 KiB chunk yields
 * at most ~16 MiB of output (memory and work). Total work is therefore about
 * MAX_FILE_SIZE_IN_BYTES + 16 MiB of inflation, regardless of zip size.
 * Junk after the final deflate block and runs of empty blocks produce no output,
 * so the counter cannot stop them (and fflate re-copies the junk on every push);
 * MAX_STALLED_BYTES does. Empty blocks interleaved with occasional output still
 * get through: they cost a few seconds at most for a file of the upload limit.
 *
 * When the entry's header declares a size (no data descriptor), the actual
 * output must match it, otherwise the archive is reported as unreadable.
 */
export function extractFitFromZip(zipBytes: Uint8Array): ExtractedFit {
  let foundName: string | undefined
  let declaredSize: number | undefined
  let tooLarge: number | undefined
  let streamError: unknown
  let finished = false
  let total = 0
  let stalledBytes = 0
  const parts: Uint8Array[] = []

  const unzip = new Unzip((file) => {
    if (foundName !== undefined || !isCandidateName(file.name)) {
      return
    }
    if (file.originalSize !== undefined && file.originalSize > MAX_FILE_SIZE_IN_BYTES) {
      tooLarge = file.originalSize
      foundName = file.name
      finished = true
      return
    }
    foundName = file.name
    declaredSize = file.originalSize
    file.ondata = (error, chunk, final) => {
      if (error) {
        streamError = error
        finished = true
        return
      }
      if (finished) {
        return
      }
      total += chunk.length
      if (total > MAX_FILE_SIZE_IN_BYTES) {
        tooLarge = total
        finished = true
        file.terminate()
        return
      }
      parts.push(chunk)
      if (final) {
        finished = true
      }
    }
    file.start()
  })
  unzip.register(UnzipInflate)

  // Streaming Unzip never validates headers, so reject non-zip input up front
  // (valid archives start with a local file header, or are empty: end record only).
  if (!hasZipSignature(zipBytes)) {
    throw new ZipUnreadableError(new Error('Missing archive signature'))
  }

  try {
    for (let offset = 0; offset < zipBytes.length && !finished; offset += PUSH_CHUNK_SIZE) {
      const end = Math.min(offset + PUSH_CHUNK_SIZE, zipBytes.length)
      const totalBefore = total
      unzip.push(zipBytes.subarray(offset, end), end === zipBytes.length)
      if (foundName !== undefined && !finished) {
        stalledBytes = total > totalBefore ? 0 : stalledBytes + (end - offset)
        if (stalledBytes > MAX_STALLED_BYTES) {
          streamError = new Error('Archive entry stopped producing output')
          finished = true
        }
      }
    }
  } catch (error) {
    throw new ZipUnreadableError(error)
  }

  if (tooLarge !== undefined) {
    throw new ZipEntryTooLargeError(tooLarge)
  }
  if (streamError !== undefined) {
    throw new ZipUnreadableError(streamError)
  }
  if (foundName === undefined) {
    throw new ZipNoFitFileError()
  }
  if (!finished) {
    throw new ZipUnreadableError(new Error('Archive entry is truncated'))
  }

  const data = new Uint8Array(total)
  let position = 0
  for (const part of parts) {
    data.set(part, position)
    position += part.length
  }
  if (declaredSize !== undefined && declaredSize !== data.length) {
    throw new ZipUnreadableError(new Error(`Entry size ${data.length} does not match declared ${declaredSize}`))
  }

  return {
    fileName: foundName.slice(foundName.lastIndexOf('/') + 1),
    data
  }
}
