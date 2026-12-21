const SECONDS_PER_HOUR = 3600
const SECONDS_PER_MINUTE = 60

export function formatShareDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds))
  const hours = Math.floor(safe / SECONDS_PER_HOUR)
  const minutes = Math.floor((safe % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE)
  const seconds = safe % SECONDS_PER_MINUTE
  return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function formatShareDistanceKm(km: number): string {
  return km.toFixed(2)
}

export function formatShareMeters(meters: number): string {
  return Math.round(meters).toLocaleString('en-US')
}

/** Truncates `text` so it fits `maxWidth`, appending an ellipsis. `measure` returns text width. */
export function truncateText(text: string, maxWidth: number, measure: (value: string) => number): string {
  if (measure(text) <= maxWidth) {
    return text
  }
  const ellipsis = '…'
  const chars = Array.from(text)
  let low = 0
  let high = chars.length
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (measure(chars.slice(0, mid).join('').trimEnd() + ellipsis) <= maxWidth) {
      low = mid
    } else {
      high = mid - 1
    }
  }
  return chars.slice(0, low).join('').trimEnd() + ellipsis
}

/**
 * Largest font size in [minSize, baseSize] whose text width fits `maxWidth`.
 * `measure(text, fontSize)` returns the rendered width.
 */
export function fitFontSize(
  text: string,
  maxWidth: number,
  baseSize: number,
  minSize: number,
  measure: (value: string, fontSize: number) => number,
): number {
  let size = baseSize
  while (size > minSize && measure(text, size) > maxWidth) {
    size -= 1
  }
  return Math.max(size, minSize)
}

/** Smallest fitting size across all items, so several values can share one consistent font size. */
export function fitSharedFontSize<T>(
  items: T[],
  maxWidth: number,
  baseSize: number,
  minSize: number,
  measure: (item: T, fontSize: number) => number,
): number {
  if (items.length === 0) {
    return baseSize
  }
  return Math.min(...items.map(item => fitFontSize('', maxWidth, baseSize, minSize, (_, size) => measure(item, size))))
}

/** Average speed with one decimal; `--` when unknown. */
export function formatShareSpeedKmh(kmh: number | null): string {
  if (kmh === null || !isFinite(kmh) || kmh <= 0) {
    return '--'
  }
  return kmh.toFixed(1)
}

/** Pace as `m:ss`; `--` when unknown. */
export function formatSharePace(secPerKm: number | null): string {
  if (secPerKm === null || !isFinite(secPerKm) || secPerKm <= 0) {
    return '--'
  }
  const total = Math.round(secPerKm)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/** Text that must be available in the canvas fonts (for `document.fonts.load`). */
export function buildFontSampleText(parts: (string | null | undefined)[]): string {
  return parts.filter(Boolean).join('')
}
