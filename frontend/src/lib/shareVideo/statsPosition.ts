import type { StatsArrangement, StatsOffset, StatsPosition } from './types'

/** Arrangements of the flyover stats, each with its positions (first = default): a row sits at the top or bottom, a column in a corner. */
export const STATS_LAYOUTS: Record<StatsArrangement, readonly StatsPosition[]> = {
  row: ['top', 'bottom'],
  column: ['topLeft', 'topRight', 'bottomLeft', 'bottomRight'],
}

export const STATS_ARRANGEMENTS: readonly StatsArrangement[] = ['row', 'column']

export const NO_STATS_OFFSET: StatsOffset = {
  x: 0,
  y: 0 
}

const MAX_OFFSET_X = 300
const MAX_OFFSET_Y = 600

type OffsetRange = readonly [min: number, max: number]

/**
 * The offset range (template units 1080 × 1920, canvas convention: y grows downwards) a position allows: the stats can only move
 * away from their anchor, never past it. `x` is null when there is no horizontal freedom (a row spans the full width).
 */
export function statsOffsetRange(arrangement: StatsArrangement, position: StatsPosition): { x: OffsetRange | null; y: OffsetRange; } {
  const y: OffsetRange = position.startsWith('bottom') ? [-MAX_OFFSET_Y, 0] : [0, MAX_OFFSET_Y]
  if (arrangement === 'row') {
    return {
      x: null,
      y 
    }
  }
  return {
    x: position.endsWith('Right') ? [-MAX_OFFSET_X, 0] : [0, MAX_OFFSET_X],
    y,
  }
}

/** A finite offset within the range of the placement; anything else (missing, NaN, a direction the position does not allow) = no shift. */
export function resolveStatsOffset(arrangement: StatsArrangement, position: StatsPosition, offset: StatsOffset | undefined): StatsOffset {
  if (!offset) {
    return NO_STATS_OFFSET
  }
  const range = statsOffsetRange(arrangement, position)
  const limit = (value: number, bounds: OffsetRange | null) =>
    bounds && Number.isFinite(value) ? Math.min(bounds[1], Math.max(bounds[0], value)) + 0 : 0
  return {
    x: limit(offset.x, range.x),
    y: limit(offset.y, range.y) 
  }
}

export type StatsOffsetAxis = 'x' | 'y'

/** How one offset axis maps onto a Mantine Slider. */
export interface StatsSliderSpec {
  min: number;
  max: number;
  /** The fill runs from the thumb to the right end: used when the rest value 0 is the right end. */
  inverted: boolean;
}

/**
 * Slider space of an offset axis. A slider dragged to the right should move the stats right / up, so the vertical axis is mirrored
 * (slider value = −offset). The range then always has 0 at one end: [0, N] is a normal slider (fill grows from the left),
 * [−N, 0] is `inverted` (fill grows from the right). Dragging away from 0 moves the stats in the physical direction the position allows.
 */
export function statsSliderSpec(axis: StatsOffsetAxis, range: OffsetRange): StatsSliderSpec {
  const [min, max] = axis === 'y' ? [-range[1], -range[0]] : range
  // `+ 0` turns a negated zero (−0) back into 0.
  return {
    min: min + 0,
    max: max + 0,
    inverted: max === 0 && min < 0 
  }
}

/** Offset (canvas units) -> slider value; its own inverse. */
export function offsetToSlider(axis: StatsOffsetAxis, value: number): number {
  return axis === 'y' ? -value + 0 : value
}

/** A valid arrangement / position pair: an unknown arrangement becomes the first one, a position not allowed for it that arrangement's first. */
export function resolveStatsPlacement(
  layouts: Record<StatsArrangement, readonly StatsPosition[]>,
  arrangement: StatsArrangement | undefined,
  position: StatsPosition | undefined,
): { arrangement: StatsArrangement; position: StatsPosition; } {
  const resolvedArrangement = arrangement && arrangement in layouts ? arrangement : STATS_ARRANGEMENTS[0]
  const positions = layouts[resolvedArrangement]
  return {
    arrangement: resolvedArrangement,
    position: position && positions.includes(position) ? position : positions[0],
  }
}

/** What the user chose for one template; missing parts fall back to the template defaults / no shift. */
export interface StatsChoice {
  arrangement?: StatsArrangement;
  /** The last position of every arrangement, so switching back restores it. */
  positions?: Partial<Record<StatsArrangement, StatsPosition>>;
  offset?: StatsOffset;
}

/** The placement a choice stands for, valid for `layouts`. */
export function resolveStatsChoice(layouts: Record<StatsArrangement, readonly StatsPosition[]>, choice: StatsChoice | undefined) {
  const { arrangement } = resolveStatsPlacement(layouts, choice?.arrangement, undefined)
  const { position } = resolveStatsPlacement(layouts, arrangement, choice?.positions?.[arrangement])
  return {
    arrangement,
    position,
    offset: resolveStatsOffset(arrangement, position, choice?.offset),
  }
}

/** Next choice after picking an arrangement: its remembered position comes back, the offset (relative to the old anchor) restarts. */
export function chooseStatsArrangement(previous: StatsChoice | undefined, arrangement: StatsArrangement): StatsChoice {
  return previous?.arrangement === arrangement ? previous : {
    ...previous,
    arrangement,
    offset: NO_STATS_OFFSET 
  }
}

/** Next choice after picking a position of the current arrangement: remembered for it, the offset restarts. */
export function chooseStatsPosition(
  layouts: Record<StatsArrangement, readonly StatsPosition[]>,
  previous: StatsChoice | undefined,
  position: StatsPosition,
): StatsChoice {
  const current = resolveStatsChoice(layouts, previous)
  if (current.position === position) {
    return previous ?? {}
  }
  return {
    ...previous,
    arrangement: current.arrangement,
    positions: {
      ...previous?.positions,
      [current.arrangement]: position 
    },
    offset: NO_STATS_OFFSET,
  }
}
