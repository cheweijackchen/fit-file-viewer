import type { VideoContext2D } from '../types'

const DIGITS = '0123456789'
const MONOSPACE_TOLERANCE = 0.01

interface DigitCell {
  width: number;
  /** All digits already share one width, so the text can be drawn (and measured) as a whole. */
  monospace: boolean;
}

function measureDigitCell(ctx: VideoContext2D): DigitCell {
  const widths = Array.from(DIGITS, digit => ctx.measureText(digit).width)
  const width = Math.max(...widths)
  return {
    width,
    monospace: width - Math.min(...widths) <= MONOSPACE_TOLERANCE 
  }
}

function isDigit(char: string): boolean {
  return char >= '0' && char <= '9'
}

/**
 * Width of `text` in the context's current font when every digit takes the widest digit's width,
 * so changing numbers never change the width of a string of the same length.
 */
export function measureFixedText(ctx: VideoContext2D, text: string): number {
  const cell = measureDigitCell(ctx)
  if (cell.monospace) {
    return ctx.measureText(text).width
  }
  return Array.from(text).reduce(
    (sum, char) => sum + (isDigit(char) ? cell.width : ctx.measureText(char).width),
    0,
  )
}

/**
 * Draws `text` right-aligned at `rightX` (ctx.textAlign must be 'left'), digits centred in fixed-width
 * cells, so a value that changes does not wobble. Monospace fonts take a single fillText.
 */
export function fillFixedTextRight(ctx: VideoContext2D, text: string, rightX: number, baseline: number) {
  const cell = measureDigitCell(ctx)
  if (cell.monospace) {
    ctx.fillText(text, rightX - ctx.measureText(text).width, baseline)
    return
  }
  let x = rightX - measureFixedText(ctx, text)
  for (const char of text) {
    if (isDigit(char)) {
      ctx.fillText(char, x + ((cell.width - ctx.measureText(char).width) / 2), baseline)
      x += cell.width
    } else {
      ctx.fillText(char, x, baseline)
      x += ctx.measureText(char).width
    }
  }
}
