/** How the camera view timeline maps time to pixels and follows the playhead. */

/** The least a second takes on narrow screens; a longer video scrolls. */
export const COMPACT_PX_PER_SECOND = 24
const TICK_SECONDS = [1, 2, 5, 10, 15, 30, 60]
const MIN_TICK_PX = 44
/** The playhead is brought back into sight when it gets this close to an edge. */
const EDGE_PX = 24

export function timelineWidth(viewWidth: number, totalMs: number, compact: boolean): number {
  return compact ? Math.max(viewWidth, (totalMs / 1000) * COMPACT_PX_PER_SECOND) : viewWidth
}

/** Seconds that get a mark on the ruler, far enough apart for their labels. */
export function timelineTicks(totalMs: number, width: number): number[] {
  const step = TICK_SECONDS.find(seconds => (seconds * 1000 / totalMs) * width >= MIN_TICK_PX) ?? 60
  return Array.from({ length: Math.floor(totalMs / 1000 / step) + 1 }, (_, i) => i * step)
}

/**
 * Where to scroll so that the playhead at `x` is in sight, or null when it already is. While playing it lands near
 * the left edge, so most of what is coming shows.
 */
export function followScroll(x: number, scrollLeft: number, viewWidth: number, playing: boolean): number | null {
  if (x >= scrollLeft + EDGE_PX && x <= scrollLeft + viewWidth - EDGE_PX) {
    return null
  }
  return x - (viewWidth * (playing ? 0.2 : 0.5))
}

/** The left edge of something `width` wide, centered on `x` as far as it stays inside `viewWidth`. */
export function centeredInside(x: number, width: number, viewWidth: number): number {
  return Math.min(viewWidth - width, Math.max(0, x - (width / 2)))
}
