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

/** Generous sanity cap (template units) on a stored offset; the real limit is measured from the layout (`statsOffsetBounds`). */
const OFFSET_CAP: StatsOffset = {
  x: 1080,
  y: 1920 
}

/** A finite offset within the sanity cap; anything else (missing, NaN) = no shift. */
export function resolveStatsOffset(offset: StatsOffset | undefined): StatsOffset {
  if (!offset) {
    return NO_STATS_OFFSET
  }
  const limit = (value: number, cap: number) => (Number.isFinite(value) ? Math.min(cap, Math.max(-cap, value)) + 0 : 0)
  return {
    x: limit(offset.x, OFFSET_CAP.x),
    y: limit(offset.y, OFFSET_CAP.y) 
  }
}

export type StatsOffsetAxis = 'x' | 'y'

/** How one offset axis maps onto a Mantine Slider with a centred track. */
export interface StatsSliderSpec {
  /** Selectable limits (the real bounds, in slider space). */
  min: number;
  max: number;
  /** Symmetric track around 0, wide enough for the larger side and rounded up to the step, so 0 sits at the centre. */
  domain: [number, number];
}

/**
 * Slider space of an offset axis. A slider dragged to the right should move the stats right / up, so the vertical axis is mirrored
 * (slider value = −offset). The thumb is limited to the real bounds, while the track is symmetric so that 0 is its centre.
 */
export function statsSliderSpec(axis: StatsOffsetAxis, bounds: readonly [min: number, max: number], step: number): StatsSliderSpec {
  const [min, max] = axis === 'y' ? [-bounds[1], -bounds[0]] : bounds
  const radius = Math.max(step, Math.ceil(Math.max(Math.abs(min), Math.abs(max)) / step) * step)
  // `+ 0` turns a negated zero (−0) back into 0.
  return {
    min: min + 0,
    max: max + 0,
    domain: [-radius, radius],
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
