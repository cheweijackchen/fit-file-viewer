/** Travel before a press counts as a swipe. */
export const SWIPE_START_PX = 8
/** Share of the width that turns the page. */
const PAGE_RATIO = 0.25
/** A faster swipe (px/ms) turns the page however short it is. */
const FLICK_VELOCITY = 0.4

interface SwipeInput {
  /** Travel from press to release; negative = to the left. */
  deltaX: number;
  durationMs: number;
  width: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

/** Where a released swipe leads; null = back to where it was. */
export function resolveSwipe({ deltaX, durationMs, width, hasPrevious, hasNext }: SwipeInput): 'previous' | 'next' | null {
  const distance = Math.abs(deltaX)
  const fast = distance / Math.max(1, durationMs) >= FLICK_VELOCITY
  if (distance < SWIPE_START_PX || (!fast && distance < width * PAGE_RATIO)) {
    return null
  }
  if (deltaX > 0) {
    return hasPrevious ? 'previous' : null
  }
  return hasNext ? 'next' : null
}
