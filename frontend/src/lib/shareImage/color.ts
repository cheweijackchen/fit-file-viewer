import type { ShareTextColorId } from './types'

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export type BackdropChoice = 'dark' | 'light'

const HEX_PATTERN = /^#([\da-f]{3}|[\da-f]{6})$/i
const RGB_PATTERN = /^rgb\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*\)$/i
const BYTE_MAX = 255
const SHORT_HEX_LENGTH = 3

/** Parses an opaque `#rgb` / `#rrggbb` / `rgb(r, g, b)` string; anything else (alpha, names) is rejected. */
export function parseOpaqueColor(input: string): Rgb | null {
  const text = input.trim()
  const hex = HEX_PATTERN.exec(text)
  if (hex) {
    const digits = hex[1].length === SHORT_HEX_LENGTH
      ? [...hex[1]].map(char => char + char).join('')
      : hex[1]
    return {
      r: Number.parseInt(digits.slice(0, 2), 16),
      g: Number.parseInt(digits.slice(2, 4), 16),
      b: Number.parseInt(digits.slice(4, 6), 16),
    }
  }
  const rgb = RGB_PATTERN.exec(text)
  if (rgb) {
    const [r, g, b] = [rgb[1], rgb[2], rgb[3]].map(Number)
    if ([r, g, b].every(channel => channel <= BYTE_MAX)) {
      return {
        r,
        g,
        b 
      }
    }
  }
  return null
}

/**
 * Normalizes user-typed hex (`#RGB` / `#RRGGBB`, `#` optional, any case, surrounding whitespace)
 * to uppercase `#RRGGBB`; anything else (alpha, wrong length, non-hex chars) returns null.
 */
export function normalizeHexInput(input: string): string | null {
  const text = input.trim()
  const withHash = text.startsWith('#') ? text : `#${text}`
  const rgb = HEX_PATTERN.test(withHash) ? parseOpaqueColor(withHash) : null
  return rgb ? toHex(rgb).toUpperCase() : null
}

export function toHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b].map(channel => channel.toString(16).padStart(2, '0')).join('')}`
}

/** Same opaque color with an alpha channel (for canvas shadows); unparsable input is returned as is. */
export function withAlpha(color: string, alpha: number): string {
  const rgb = parseOpaqueColor(color)
  return rgb ? `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})` : color
}

/** White text reads on a dark preview backdrop, black text on a light one. */
export function getBackdropForText(id: ShareTextColorId): BackdropChoice {
  return id === 'white' ? 'dark' : 'light'
}
