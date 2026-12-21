import type { StatsArrangement, StatsOffset, StatsPosition } from './types'

/** Arrangements of the flyover stats, each with its positions (first = default): a row sits at the top or bottom, a column in a corner. */
export const STATS_LAYOUTS: Record<StatsArrangement, readonly StatsPosition[]> = {
  row: ['top', 'bottom'],
  column: ['topLeft', 'topRight', 'bottomLeft', 'bottomRight'],
}

export const STATS_ARRANGEMENTS: readonly StatsArrangement[] = ['row', 'column']

/** Slider range of the stats fine-tuning in template units (1080 × 1920); the overlay still limits it to the frame. */
export const STATS_OFFSET_RANGE = {
  x: 300,
  y: 600 
} as const

export const NO_STATS_OFFSET: StatsOffset = {
  x: 0,
  y: 0 
}

/** A finite offset within the slider range; anything else (missing, NaN) = no shift. */
export function resolveStatsOffset(offset: StatsOffset | undefined): StatsOffset {
  if (!offset) {
    return NO_STATS_OFFSET
  }
  const limit = (value: number, range: number) => Number.isFinite(value) ? Math.min(range, Math.max(-range, value)) : 0
  return {
    x: limit(offset.x, STATS_OFFSET_RANGE.x),
    y: limit(offset.y, STATS_OFFSET_RANGE.y) 
  }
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
  return {
    arrangement,
    position: resolveStatsPlacement(layouts, arrangement, choice?.positions?.[arrangement]).position,
    offset: resolveStatsOffset(choice?.offset),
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
