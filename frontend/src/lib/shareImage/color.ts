import type { ShareColor, ShareColorId, ShareTextColorId } from './types'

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

// Foreground luminance above which a dark backdrop reads better: the point where contrast
// against black equals contrast against white.
const LUMINANCE_THRESHOLD = 0.179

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

export function toHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b].map(channel => channel.toString(16).padStart(2, '0')).join('')}`
}

function linearize(channel: number): number {
  const s = channel / BYTE_MAX
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function getRelativeLuminance({ r, g, b }: Rgb): number {
  return (0.2126 * linearize(r)) + (0.7152 * linearize(g)) + (0.0722 * linearize(b))
}

/** Light foregrounds get a dark preview backdrop, dark foregrounds a light one. */
export function getBackdropForRgb(rgb: Rgb): BackdropChoice {
  return getRelativeLuminance(rgb) > LUMINANCE_THRESHOLD ? 'dark' : 'light'
}

const PRESET_BACKDROPS: Record<ShareColorId, BackdropChoice> = {
  white: 'dark',
  black: 'light',
  brand: 'dark',
}

export function getBackdropForColor(color: ShareColor): BackdropChoice {
  if (color.kind === 'preset') {
    return PRESET_BACKDROPS[color.id]
  }
  const rgb = parseOpaqueColor(color.value)
  return rgb ? getBackdropForRgb(rgb) : 'dark'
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
