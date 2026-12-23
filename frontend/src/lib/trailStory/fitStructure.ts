import { TrailRouteError } from './routeError'

const CRC_SIZE = 2
const HEADER_SIZES: ReadonlySet<number> = new Set([12, 14])
const FILE_MARKER = '.FIT'
const DEFINITION_FIXED_SIZE = 6
const FIELD_SPEC_SIZE = 3
const FIELD_DESCRIPTION_MESSAGE = 206
const INVALID_UINT8 = 0xFF

interface Definition {
  /** bytes of one data message, without its record header */
  dataSize: number;
  /** field_description only: offsets of developer_data_index / field_definition_number inside a data message */
  descriptionOffsets: { fieldNumber: number; offset: number; }[];
}

interface FieldSpec {
  fieldNumber: number;
  size: number;
  typeByte: number;
}

function invalid(reason: string): TrailRouteError {
  return new TrailRouteError('parse-failed', { cause: new Error(`Invalid FIT file: ${reason}`) })
}

/** Returns where the message data of the first FIT segment starts and ends (chained segments may follow it). */
function readHeader(bytes: Uint8Array): { start: number; end: number; } {
  const headerSize = bytes[0]
  if (!HEADER_SIZES.has(headerSize) || bytes.length < headerSize) {
    throw invalid('header size')
  }
  if (String.fromCharCode(...bytes.subarray(8, 12)) !== FILE_MARKER) {
    throw invalid('missing marker')
  }
  const dataSize = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(4, true)
  const end = headerSize + dataSize
  if (end + CRC_SIZE > bytes.length) {
    throw invalid('declared data is longer than the file')
  }
  return {
    start: headerSize,
    end
  }
}

function readFieldSpecs(bytes: Uint8Array, start: number, count: number, end: number): FieldSpec[] {
  if (start + (count * FIELD_SPEC_SIZE) > end) {
    throw invalid('definition runs past the data')
  }
  return Array.from({ length: count }, (_, i) => {
    const at = start + (i * FIELD_SPEC_SIZE)
    const size = bytes[at + 1]
    if (size === 0) {
      throw invalid('field of size 0')
    }
    return {
      fieldNumber: bytes[at],
      size,
      typeByte: bytes[at + 2]
    }
  })
}

function descriptionOffsets(fields: readonly FieldSpec[]): Definition['descriptionOffsets'] {
  const result: Definition['descriptionOffsets'] = []
  let offset = 0
  for (const { fieldNumber, size, typeByte } of fields) {
    if (fieldNumber <= 1) {
      // Anything but a plain single byte would be decoded differently by the parser.
      if (size !== 1 || (typeByte & 0x80) !== 0) {
        throw invalid('unexpected field description layout')
      }
      result.push({
        fieldNumber,
        offset
      })
    }
    offset += size
  }
  return result
}

function readDefinition(
  bytes: Uint8Array,
  at: number,
  end: number,
  developerFields: ReadonlySet<string>,
): { definition: Definition; next: number; } {
  if (at + DEFINITION_FIXED_SIZE > end) {
    throw invalid('definition runs past the data')
  }
  const hasDeveloperData = (bytes[at] & 0x20) !== 0
  const littleEndian = bytes[at + 2] === 0
  const globalNumber = littleEndian
    ? bytes[at + 3] | (bytes[at + 4] << 8)
    : bytes[at + 4] | (bytes[at + 3] << 8)
  const fields = readFieldSpecs(bytes, at + DEFINITION_FIXED_SIZE, bytes[at + 5], end)
  let next = at + DEFINITION_FIXED_SIZE + (fields.length * FIELD_SPEC_SIZE)

  let developer: FieldSpec[] = []
  if (hasDeveloperData) {
    if (next >= end) {
      throw invalid('definition runs past the data')
    }
    developer = readFieldSpecs(bytes, next + 1, bytes[next], end)
    next += 1 + (developer.length * FIELD_SPEC_SIZE)
  }
  // The parser skips undescribed developer fields, which would shift every following message.
  // Byte 3 of a developer field spec is its developer data index.
  if (developer.some(f => !developerFields.has(`${f.typeByte}:${f.fieldNumber}`))) {
    throw invalid('developer field without a description')
  }

  const isDescription = globalNumber === FIELD_DESCRIPTION_MESSAGE
  if (isDescription && developer.length > 0) {
    throw invalid('unexpected field description layout')
  }
  return {
    definition: {
      dataSize: [...fields, ...developer].reduce((sum, f) => sum + f.size, 0),
      descriptionOffsets: isDescription ? descriptionOffsets(fields) : [],
    },
    next,
  }
}

function describedField(bytes: Uint8Array, dataStart: number, definition: Definition): string | undefined {
  const values: (number | undefined)[] = [undefined, undefined]
  for (const { fieldNumber, offset } of definition.descriptionOffsets) {
    const value = bytes[dataStart + offset]
    if (value !== INVALID_UINT8) {
      values[fieldNumber] = value
    }
  }
  const [developerIndex, fieldNumber] = values
  return developerIndex === undefined || fieldNumber === undefined ? undefined : `${developerIndex}:${fieldNumber}`
}

/**
 * Linear walk over the message structure, run before the FIT parser: the parser trusts every declared
 * length, so a crafted or truncated file could exhaust memory, hang it or yield made-up points.
 * Only the first segment is checked because the parser reads nothing after it.
 */
export function assertFitStructure(bytes: Uint8Array): void {
  const { start, end } = readHeader(bytes)
  const definitions = new Map<number, Definition>()
  const developerFields = new Set<string>()
  let at = start

  while (at < end) {
    const header = bytes[at]
    const compressed = (header & 0x80) !== 0
    const local = compressed ? (header & 0x60) >> 5 : header & 0x0F

    if (!compressed && (header & 0x40) !== 0) {
      const { definition, next } = readDefinition(bytes, at, end, developerFields)
      definitions.set(local, definition)
      at = next
      continue
    }

    const definition = definitions.get(local)
    if (!definition) {
      throw invalid('undefined local message')
    }
    const next = at + 1 + definition.dataSize
    if (next > end) {
      throw invalid('message runs past the data')
    }
    const described = describedField(bytes, at + 1, definition)
    if (described) {
      developerFields.add(described)
    }
    at = next
  }
}
