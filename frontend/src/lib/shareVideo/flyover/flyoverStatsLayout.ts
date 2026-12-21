import type { FlyoverStatsState } from './flyoverStatsState'
import { fitFontSize, fitSharedFontSize, truncateText } from '../../shareImage/format'
import type { StatReservation } from '../liveStats'
import { fitFixedStatWidth, setFont } from './flyoverStatsText'
import type { ShareVideoOptions, VideoContext2D } from '../types'

export type FlyoverStatsLayout = 'top' | 'bottom' | 'side'

const MARGIN_X = 60
const TITLE_SIZE = 60
const TITLE_MIN_SIZE = 36
const TITLE_BASELINE = 150
const LABEL_SIZE = 28
const LABEL_MIN_SIZE = 18
const ROW_VALUE_SIZE = 72
const SIDE_VALUE_SIZE = 64
const VALUE_MIN_SIZE = 24
const CELL_PADDING = 12
const LABEL_GAP = 16
/** Digit height relative to the font size, to place the value baseline under its label. */
const DIGIT_HEIGHT = 0.85
const STATS_TOP_WITH_TITLE = 215
const STATS_TOP_WITHOUT_TITLE = 115
const SIDE_COLUMN_WIDTH = 500
const SIDE_ROW_GAP = 30
const BOTTOM_MARGIN = 150
const TITLE_SCRIM_PAD = 130
const STATS_SCRIM_PAD = 150
const SCRIM_ALPHA = 0.6
const TITLE_SCRIM_ALPHA = 0.5

export interface TitlePlan {
  text: string;
  size: number;
  x: number;
  baseline: number;
  align: 'center' | 'left';
}

export interface StatPlan {
  /** Center of the cell ('center') or left edge of the column ('left'). */
  x: number;
  align: 'center' | 'left';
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

export type ScrimPlan =
  | { kind: 'linear'; top: number; bottom: number; strongEnd: 'top' | 'bottom'; alpha: number; }
  | { kind: 'radial'; cx: number; cy: number; radius: number; alpha: number; }

export interface OverlayPlan {
  title: TitlePlan | null;
  stats: StatPlan[];
  scrims: ScrimPlan[];
}

interface PlanInput {
  ctx: VideoContext2D;
  layout: FlyoverStatsLayout;
  options: ShareVideoOptions;
  size: { width: number; height: number; };
  state: FlyoverStatsState;
}

function planTitle({ ctx, layout, options, size }: PlanInput): TitlePlan | null {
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
  const left = layout === 'side'
  return {
    text,
    size: fontSize,
    x: left ? MARGIN_X : size.width / 2,
    baseline: TITLE_BASELINE,
    align: left ? 'left' : 'center',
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
  const cellWidth = (size.width - (MARGIN_X * 2)) / count
  const maxWidth = cellWidth - (CELL_PADDING * 2)
  const metrics = planStatMetrics(input, maxWidth, ROW_VALUE_SIZE)
  const valueDrop = LABEL_GAP + Math.round(metrics.valueSize * DIGIT_HEIGHT)
  const valueBaseline = valueBaselineAt ?? ((labelBaseline ?? 0) + valueDrop)
  const label = labelBaseline ?? (valueBaseline - valueDrop)
  return metrics.widths.map((width, i) => ({
    x: MARGIN_X + (cellWidth * (i + 0.5)),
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

function planSideStats(input: PlanInput, top: number): StatPlan[] {
  const metrics = planStatMetrics(input, SIDE_COLUMN_WIDTH, SIDE_VALUE_SIZE)
  const valueDrop = LABEL_GAP + Math.round(metrics.valueSize * DIGIT_HEIGHT)
  const pitch = metrics.labelSize + valueDrop + SIDE_ROW_GAP
  return metrics.widths.map((width, i) => ({
    x: MARGIN_X,
    align: 'left',
    valueSize: metrics.valueSize,
    unitSize: metrics.unitSize,
    labelSize: metrics.labelSize,
    labelMaxWidth: SIDE_COLUMN_WIDTH,
    slotWidth: width.slot,
    unitWidth: width.unit,
    labelBaseline: top + (i * pitch) + metrics.labelSize,
    valueBaseline: top + (i * pitch) + metrics.labelSize + valueDrop,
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

/** Where everything goes for one layout; measured once, with the fonts the renderer was built with. */
export function planOverlay(input: PlanInput): OverlayPlan {
  const { layout, size, state } = input
  const title = planTitle(input)
  if (state.stats.length === 0) {
    return {
      title,
      stats: [],
      scrims: titleScrim(title) 
    }
  }
  const statsTop = title ? STATS_TOP_WITH_TITLE : STATS_TOP_WITHOUT_TITLE
  if (layout === 'bottom') {
    const stats = planRowStats(input, null, size.height - BOTTOM_MARGIN)
    return {
      title,
      stats,
      scrims: [...titleScrim(title), {
        kind: 'linear',
        top: stats[0].labelBaseline - STATS_SCRIM_PAD - 50,
        bottom: size.height,
        strongEnd: 'bottom',
        alpha: SCRIM_ALPHA,
      }],
    }
  }
  if (layout === 'side') {
    const stats = planSideStats(input, statsTop)
    const last = stats[stats.length - 1]
    const middle = (statsTop + last.valueBaseline) / 2
    return {
      title,
      stats,
      scrims: [...titleScrim(title), {
        kind: 'radial',
        cx: 0,
        cy: middle,
        radius: Math.max(((last.valueBaseline - statsTop) * 0.75) + STATS_SCRIM_PAD, 640),
        alpha: SCRIM_ALPHA,
      }],
    }
  }
  const stats = planRowStats(input, statsTop + LABEL_SIZE, null)
  return {
    title,
    stats,
    scrims: [{
      kind: 'linear',
      top: 0,
      bottom: stats[0].valueBaseline + STATS_SCRIM_PAD,
      strongEnd: 'top',
      alpha: SCRIM_ALPHA,
    }],
  }
}
