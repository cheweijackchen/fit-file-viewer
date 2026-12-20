export type SheetSnap = 'collapsed' | 'half'

/** Where the sheet rests when the dialog opens. */
export const DEFAULT_SHEET_SNAP: SheetSnap = 'collapsed'

/** Release velocity is measured over the last stretch of the drag (ms). */
export const SHEET_VELOCITY_WINDOW_MS = 100

export interface SheetDragSample {
  time: number;
  y: number;
}

/** Release velocity (px/ms, positive = downward) from which a flick decides the snap on its own. */
export const SHEET_FLICK_VELOCITY = 0.4

interface ResolveSnapInput {
  /** Snap the drag started from. */
  from: SheetSnap;
  /** Pointer displacement since the drag started (px, positive = downward). */
  deltaY: number;
  /** Release velocity (px/ms, positive = downward). */
  velocityY: number;
  /** Distance between the half and the collapsed position (px). */
  travel: number;
}

/** Keeps the sheet offset (0 = half, `travel` = collapsed) inside its range. */
export function clampSheetOffset(offset: number, travel: number): number {
  return Math.min(Math.max(offset, 0), Math.max(travel, 0))
}

/** Offset of a snap from the half position (px). */
export function getSnapOffset(snap: SheetSnap, travel: number): number {
  return snap === 'half' ? 0 : Math.max(travel, 0)
}

/** Picks the snap a released drag settles on: a flick decides by direction, a slow drag by the nearer snap. */
export function resolveSheetSnap({ from, deltaY, velocityY, travel }: ResolveSnapInput): SheetSnap {
  if (travel <= 0) {
    return from
  }
  if (Math.abs(velocityY) >= SHEET_FLICK_VELOCITY) {
    return velocityY > 0 ? 'collapsed' : 'half'
  }
  const offset = clampSheetOffset(getSnapOffset(from, travel) + deltaY, travel)
  return offset > travel / 2 ? 'collapsed' : 'half'
}

/** Release velocity (px/ms, positive = downward) from the samples inside the window ending at `releaseTime`; 0 when it can't be measured. */
export function getReleaseVelocity(samples: SheetDragSample[], releaseTime: number, windowMs: number = SHEET_VELOCITY_WINDOW_MS): number {
  const recent = samples.filter(sample => releaseTime - sample.time <= windowMs)
  const first = recent[0]
  const last = recent.at(-1)
  if (!first || !last) {
    return 0
  }
  const elapsed = last.time - first.time
  return elapsed > 0 ? (last.y - first.y) / elapsed : 0
}
