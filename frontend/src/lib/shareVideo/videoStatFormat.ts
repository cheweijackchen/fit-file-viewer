import { formatSharePace, formatShareSpeedKmh } from '../shareImage/format'

/**
 * Video-only number formats: pace minutes and speed integers are zero-padded to two digits, so the
 * value always has the same width and no gap opens up next to the icon. shareImage keeps its own formats.
 */

const NO_VALUE = '--'

/** `5:30` → `05:30`; anything that is not `m:ss` (e.g. `--`) is returned as is. */
export function padPaceText(text: string): string {
  return /^\d:\d\d$/.test(text) ? `0${text}` : text
}

/** `5.2` → `05.2`; anything that is not `d.d` (e.g. `--`) is returned as is. */
export function padSpeedText(text: string): string {
  return /^\d\.\d$/.test(text) ? `0${text}` : text
}

export function formatVideoPace(secPerKm: number | null): string {
  return padPaceText(formatSharePace(secPerKm))
}

/** Speeds above 99.9 km/h (more than two integer digits) are not shown: `--`. */
export function formatVideoSpeed(kmh: number | null): string {
  if (kmh !== null && Math.round(kmh * 10) / 10 > 99.9) {
    return NO_VALUE
  }
  return padSpeedText(formatShareSpeedKmh(kmh))
}
