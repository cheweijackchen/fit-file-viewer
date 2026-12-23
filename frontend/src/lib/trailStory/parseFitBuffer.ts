import FitParser from 'fit-file-parser'
import { FIT_PARSER_LENGTH_UNIT, FIT_PARSER_SPEED_UNIT } from '@/constants/fitData'
import type { ParsedFit } from '@/model/fitParser'

export async function parseFitBuffer(buffer: ArrayBuffer | Uint8Array): Promise<ParsedFit> {
  const parser = new FitParser({
    force: true,
    mode: 'list',
    speedUnit: FIT_PARSER_SPEED_UNIT,
    lengthUnit: FIT_PARSER_LENGTH_UNIT,
  })
  const arrayBuffer = buffer instanceof Uint8Array
    ? buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer
    : buffer
  return await parser.parseAsync(arrayBuffer) as ParsedFit
}
