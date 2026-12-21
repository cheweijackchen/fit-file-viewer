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

type StatsLayouts = Record<StatsArrangement, readonly StatsPosition[]>

/** What the user chose for one template's placement; missing parts fall back to the template defaults. Independent of the offset. */
export interface StatsPlacementChoice {
  arrangement?: StatsArrangement;
  /** The last position of every arrangement, so switching back restores it. */
  positions?: Partial<Record<StatsArrangement, StatsPosition>>;
}

/** The valid placement a choice stands for, for `layouts`. */
export function resolveStatsPlacementChoice(layouts: StatsLayouts, choice: StatsPlacementChoice | undefined) {
  const { arrangement } = resolveStatsPlacement(layouts, choice?.arrangement, undefined)
  const { position } = resolveStatsPlacement(layouts, arrangement, choice?.positions?.[arrangement])
  return {
    arrangement,
    position 
  }
}

/** Next choice after picking an arrangement (its remembered position comes back); the same object when nothing changes. */
export function chooseStatsArrangement(layouts: StatsLayouts, previous: StatsPlacementChoice | undefined, arrangement: StatsArrangement): StatsPlacementChoice | undefined {
  if (resolveStatsPlacementChoice(layouts, previous).arrangement === arrangement) {
    return previous
  }
  return {
    ...previous,
    arrangement 
  }
}

/** Next choice after picking a position of the current arrangement (remembered for it); the same object when nothing changes. */
export function chooseStatsPosition(layouts: StatsLayouts, previous: StatsPlacementChoice | undefined, position: StatsPosition): StatsPlacementChoice | undefined {
  const current = resolveStatsPlacementChoice(layouts, previous)
  if (current.position === position) {
    return previous
  }
  return {
    ...previous,
    arrangement: current.arrangement,
    positions: {
      ...previous?.positions,
      [current.arrangement]: position 
    },
  }
}

/**
 * Stores a new placement for template `id` and restarts its offset (it is relative to the old anchor), without mutating the maps.
 * A placement that is unchanged (same reference) leaves both maps as they are.
 */
export function applyStatsPlacement<K extends string>(
  placements: Partial<Record<K, StatsPlacementChoice>>,
  offsets: Partial<Record<K, StatsOffset>>,
  id: K,
  next: StatsPlacementChoice | undefined,
) {
  if (next === placements[id]) {
    return {
      placements,
      offsets 
    }
  }
  return {
    placements: {
      ...placements,
      [id]: next 
    },
    offsets: {
      ...offsets,
      [id]: NO_STATS_OFFSET 
    },
  }
}
