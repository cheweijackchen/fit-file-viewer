import type { ScrimPlan } from './flyoverOverlayKit'
import type { FlyoverStatsState } from './flyoverStatsState'
import type { Rect } from './labelLayout'
import { MAP_ATTRIBUTION_RESERVE } from './mapAttribution'
import { fitFontSize, fitSharedFontSize, truncateText } from '../../shareImage/format'
import type { StatReservation } from '../liveStats'
import { fitFixedStatWidth, setFont } from './flyoverStatsText'
import type { ShareVideoOptions, StatsArrangement, StatsOffsetBounds, StatsPosition, VideoContext2D } from '../types'
import { isPortrait, type VideoSize } from '../videoSize'

export type FlyoverStatsLayout = StatsArrangement

const MARGIN_X = 60
const TITLE_SIZE = 60
const TITLE_MIN_SIZE = 36
const LABEL_SIZE = 28
const LABEL_MIN_SIZE = 18
const ROW_VALUE_SIZE = 72
const SIDE_VALUE_SIZE = 64
const VALUE_MIN_SIZE = 24
const CELL_PADDING = 12
const LABEL_GAP = 16
/** Digit height relative to the font size, to place the value baseline under its label. */
const DIGIT_HEIGHT = 0.85
const SIDE_COLUMN_WIDTH = 500
const SIDE_ROW_GAP = 30
/** Vertical placement in a 9:16 frame, whose top and bottom a phone's own interface covers. */
const PORTRAIT_METRICS = {
  titleBaseline: 150,
  statsTopWithTitle: 215,
  statsTopWithoutTitle: 115,
  bottomMargin: 150,
  maxRowWidth: Infinity,
}
/** Square and landscape frames are shorter, and a landscape one too wide to spread a row across. */
const WIDE_METRICS = {
  titleBaseline: 110,
  statsTopWithTitle: 170,
  statsTopWithoutTitle: 80,
  bottomMargin: 100,
  maxRowWidth: 1320,
}
const metricsFor = (size: VideoSize) => (isPortrait(size) ? PORTRAIT_METRICS : WIDE_METRICS)
/** Closest the stats block may get to a frame edge when it is moved by hand. */
export const FRAME_SAFE_PADDING = 24
/** Share of the title font size that hangs below its baseline. */
const TITLE_DESCENT = 0.25
/** Clear space kept between the title and the stats block when it is moved up. */
const TITLE_STATS_GAP = 24
const TITLE_SCRIM_PAD = 130
const STATS_SCRIM_PAD = 150
const SCRIM_ALPHA = 0.6
const TITLE_SCRIM_ALPHA = 0.5

export interface TitlePlan {
  text: string;
  size: number;
  x: number;
  baseline: number;
  align: 'center' | 'left' | 'right';
}

export interface StatPlan {
  /** Center of the cell ('center'), left edge ('left') or right edge ('right') of the column. */
  x: number;
  align: 'center' | 'left' | 'right';
  valueSize: number;
  unitSize: number;
  labelSize: number;
  labelMaxWidth: number;
  /** Reserved width of the value and of its unit, so nothing moves while the numbers change. */
  slotWidth: number;
  unitWidth: number;
  labelBaseline: number;
  valueBaseline: number;
}

export interface OverlayPlan {
  title: TitlePlan | null;
  /** Already shifted by the requested offset (limited to `bounds`). */
  stats: StatPlan[];
  scrims: ScrimPlan[];
  /** How far the stats block may move from its anchored position (the one at offset 0); both ends include 0. */
  bounds: StatsOffsetBounds;
}

/** Bounding box of the drawn stats (labels, values and units), canvas units. */
export interface StatsBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface PlanInput {
  ctx: VideoContext2D;
  layout: FlyoverStatsLayout;
  /** Already valid for the layout (see resolveStatsPosition). */
  position: StatsPosition;
  options: ShareVideoOptions;
  size: { width: number; height: number; };
  state: FlyoverStatsState;
}

function isRight(position: StatsPosition): boolean {
  return position === 'topRight' || position === 'bottomRight'
}

function isBottom(position: StatsPosition): boolean {
  return position === 'bottom' || position === 'bottomLeft' || position === 'bottomRight'
}

function columnAlign(position: StatsPosition): 'left' | 'right' {
  return isRight(position) ? 'right' : 'left'
}

function planTitle({ ctx, layout, position, options, size }: PlanInput): TitlePlan | null {
  if (!options.title) {
    return null
  }
  const maxWidth = size.width - (MARGIN_X * 2)
  const measure = (text: string, fontSize: number) => {
    setFont(ctx, 700, fontSize, options.fonts.text)
    return ctx.measureText(text).width
  }
  const fontSize = fitFontSize(options.title, maxWidth, TITLE_SIZE, TITLE_MIN_SIZE, measure)
  const text = truncateText(options.title, maxWidth, value => measure(value, fontSize))
  const align = layout === 'row' ? 'center' : columnAlign(position)
  return {
    text,
    size: fontSize,
    x: align === 'center' ? size.width / 2 : (align === 'left' ? MARGIN_X : size.width - MARGIN_X),
    baseline: metricsFor(size).titleBaseline,
    align,
  }
}

function sharedLabelSize(ctx: VideoContext2D, options: ShareVideoOptions, reservations: StatReservation[], maxWidth: number): number {
  return fitSharedFontSize(reservations, maxWidth, LABEL_SIZE, LABEL_MIN_SIZE, (reserve, fontSize) => {
    setFont(ctx, 500, fontSize, options.fonts.text)
    return ctx.measureText(reserve.label).width
  })
}

/** Everything about the stats that does not depend on where they sit: font sizes and reserved widths. */
function planStatMetrics(input: PlanInput, maxWidth: number, baseValueSize: number) {
  const { ctx, options, state } = input
  const valueSize = fitSharedFontSize(state.reservations, maxWidth, baseValueSize, VALUE_MIN_SIZE, (reserve, fontSize) => {
    const { slot, unit } = fitFixedStatWidth(ctx, options, reserve, fontSize)
    return slot + unit
  })
  const widths = state.reservations.map(reserve => fitFixedStatWidth(ctx, options, reserve, valueSize))
  return {
    valueSize,
    unitSize: Math.round(valueSize / 2),
    labelSize: sharedLabelSize(ctx, options, state.reservations, maxWidth),
    widths,
  }
}

function planRowStats(input: PlanInput, labelBaseline: number | null, valueBaselineAt: number | null): StatPlan[] {
  const { size, state } = input
  const count = state.reservations.length
  const rowWidth = Math.min(size.width - (MARGIN_X * 2), metricsFor(size).maxRowWidth)
  const rowLeft = (size.width - rowWidth) / 2
  const cellWidth = rowWidth / count
  const maxWidth = cellWidth - (CELL_PADDING * 2)
  const metrics = planStatMetrics(input, maxWidth, ROW_VALUE_SIZE)
  const valueDrop = LABEL_GAP + Math.round(metrics.valueSize * DIGIT_HEIGHT)
  const valueBaseline = valueBaselineAt ?? ((labelBaseline ?? 0) + valueDrop)
  const label = labelBaseline ?? (valueBaseline - valueDrop)
  return metrics.widths.map((width, i) => ({
    x: rowLeft + (cellWidth * (i + 0.5)),
    align: 'center',
    valueSize: metrics.valueSize,
    unitSize: metrics.unitSize,
    labelSize: metrics.labelSize,
    labelMaxWidth: maxWidth,
    slotWidth: width.slot,
    unitWidth: width.unit,
    labelBaseline: label,
    valueBaseline,
  }))
}

/** Column of stats; `anchor` fixes either the top of the first label or the baseline of the last value. */
function planColumnStats(input: PlanInput, anchor: { top: number; } | { bottomValueBaseline: number; }): StatPlan[] {
  const metrics = planStatMetrics(input, SIDE_COLUMN_WIDTH, SIDE_VALUE_SIZE)
  const valueDrop = LABEL_GAP + Math.round(metrics.valueSize * DIGIT_HEIGHT)
  const pitch = metrics.labelSize + valueDrop + SIDE_ROW_GAP
  const align = columnAlign(input.position)
  const x = align === 'left' ? MARGIN_X : input.size.width - MARGIN_X
  const count = metrics.widths.length
  const firstLabelBaseline = 'top' in anchor
    ? anchor.top + metrics.labelSize
    : anchor.bottomValueBaseline - valueDrop - ((count - 1) * pitch)
  return metrics.widths.map((width, i) => ({
    x,
    align,
    valueSize: metrics.valueSize,
    unitSize: metrics.unitSize,
    labelSize: metrics.labelSize,
    labelMaxWidth: SIDE_COLUMN_WIDTH,
    slotWidth: width.slot,
    unitWidth: width.unit,
    labelBaseline: firstLabelBaseline + (i * pitch),
    valueBaseline: firstLabelBaseline + (i * pitch) + valueDrop,
  }))
}

function titleScrim(title: TitlePlan | null): ScrimPlan[] {
  return title ? [{
    kind: 'linear',
    top: 0,
    bottom: title.baseline + TITLE_SCRIM_PAD,
    strongEnd: 'top',
    alpha: TITLE_SCRIM_ALPHA,
  }] : []
}

/** Horizontal extent of a stat, from the widest of its value (with unit) and its label. */
function statExtent(input: PlanInput, plan: StatPlan, reserve: StatReservation): { left: number; right: number; } {
  setFont(input.ctx, 500, plan.labelSize, input.options.fonts.text)
  const label = Math.min(input.ctx.measureText(reserve.label).width, plan.labelMaxWidth)
  const width = Math.max(plan.slotWidth + plan.unitWidth, label)
  if (plan.align === 'center') {
    return {
      left: plan.x - (width / 2),
      right: plan.x + (width / 2) 
    }
  }
  return plan.align === 'left' ? {
    left: plan.x,
    right: plan.x + width 
  } : {
    left: plan.x - width,
    right: plan.x 
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function statsBox(input: PlanInput, stats: StatPlan[]): StatsBox {
  const extents = stats.map((plan, i) => statExtent(input, plan, input.state.reservations[i]))
  return {
    left: Math.min(...extents.map(e => e.left)),
    right: Math.max(...extents.map(e => e.right)),
    top: stats[0].labelBaseline - stats[0].labelSize,
    bottom: stats[stats.length - 1].valueBaseline,
  }
}

const NO_BOUNDS: StatsOffsetBounds = {
  x: [0, 0],
  y: [0, 0],
}

/**
 * How far a stats block (its bounding box at the anchored position) can move before it leaves the frame (keeping
 * `FRAME_SAFE_PADDING`) or, moving up, touches the title (`titleBottom`; null = no title). Whole units, always containing 0.
 */
export function statsOffsetBounds(
  box: StatsBox,
  titleBottom: number | null,
  size: { width: number; height: number; },
  bottomPadding = FRAME_SAFE_PADDING,
): StatsOffsetBounds {
  const topLimit = titleBottom === null ? FRAME_SAFE_PADDING : Math.max(FRAME_SAFE_PADDING, titleBottom + TITLE_STATS_GAP)
  return {
    x: [
      Math.min(0, Math.ceil(FRAME_SAFE_PADDING - box.left)),
      Math.max(0, Math.floor(size.width - FRAME_SAFE_PADDING - box.right)),
    ],
    y: [
      Math.min(0, Math.ceil(topLimit - box.top)),
      Math.max(0, Math.floor(size.height - bottomPadding - box.bottom)),
    ],
  }
}

/** Shifts the anchored stats by the requested offset, limited to the bounds the block itself allows. */
function applyOffset(stats: StatPlan[], offset: { x: number; y: number; } | undefined, bounds: StatsOffsetBounds): StatPlan[] {
  if (!offset) {
    return stats
  }
  const dx = clamp(offset.x, bounds.x[0], bounds.x[1])
  const dy = clamp(offset.y, bounds.y[0], bounds.y[1])
  return stats.map(plan => ({
    ...plan,
    x: plan.x + dx,
    labelBaseline: plan.labelBaseline + dy,
    valueBaseline: plan.valueBaseline + dy,
  }))
}

/** Where everything goes for one layout and position; measured once, with the fonts the renderer was built with. */
export function planOverlay(input: PlanInput): OverlayPlan {
  const { layout, position, size, state } = input
  const title = planTitle(input)
  if (state.stats.length === 0) {
    return {
      title,
      stats: [],
      scrims: titleScrim(title),
      bounds: NO_BOUNDS,
    }
  }
  const metrics = metricsFor(size)
  const statsTop = title ? metrics.statsTopWithTitle : metrics.statsTopWithoutTitle
  const titleBottom = title ? title.baseline + (title.size * TITLE_DESCENT) : null
  const anchored = layout === 'column'
    ? planColumnStats(input, isBottom(position) ? { bottomValueBaseline: size.height - metrics.bottomMargin } : { top: statsTop })
    : (position === 'bottom' ? planRowStats(input, null, size.height - metrics.bottomMargin) : planRowStats(input, statsTop + LABEL_SIZE, null))
  const bounds = statsOffsetBounds(statsBox(input, anchored), titleBottom, size, MAP_ATTRIBUTION_RESERVE)
  const stats = applyOffset(anchored, input.options.statsOffset, bounds)
  if (layout === 'column') {
    const first = stats[0]
    const last = stats[stats.length - 1]
    const top = first.labelBaseline - first.labelSize
    return {
      title,
      stats,
      bounds,
      scrims: [...titleScrim(title), {
        kind: 'radial',
        cx: isRight(position) ? size.width : 0,
        cy: (top + last.valueBaseline) / 2,
        radius: Math.max(((last.valueBaseline - top) * 0.75) + STATS_SCRIM_PAD, 640),
        alpha: SCRIM_ALPHA,
      }],
    }
  }
  if (position === 'bottom') {
    return {
      title,
      stats,
      bounds,
      scrims: [...titleScrim(title), {
        kind: 'linear',
        top: stats[0].labelBaseline - STATS_SCRIM_PAD - 50,
        bottom: size.height,
        strongEnd: 'bottom',
        alpha: SCRIM_ALPHA,
      }],
    }
  }
  return {
    title,
    stats,
    bounds,
    scrims: [{
      kind: 'linear',
      top: 0,
      bottom: stats[0].valueBaseline + STATS_SCRIM_PAD,
      strongEnd: 'top',
      alpha: SCRIM_ALPHA,
    }],
  }
}

/** The title and the stats block of a plan, as drawn. */
export function overlayAreas(input: PlanInput, { title, stats }: OverlayPlan): Rect[] {
  const areas: Rect[] = stats.length > 0 ? [statsBox(input, stats)] : []
  if (!title) {
    return areas
  }
  setFont(input.ctx, 700, title.size, input.options.fonts.text)
  const width = input.ctx.measureText(title.text).width
  const left = title.align === 'center' ? title.x - (width / 2) : (title.align === 'left' ? title.x : title.x - width)
  return [{
    left,
    top: title.baseline - title.size,
    right: left + width,
    bottom: title.baseline + (title.size * TITLE_DESCENT),
  }, ...areas]
}
