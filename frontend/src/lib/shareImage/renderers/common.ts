import { withAlpha } from '../color'
import { fitSharedFontSize, truncateText } from '../format'
import { stackBlocks, stackFromTop } from '../layout'
import { measureTrack, projectTrack } from '../projection'
import {
  type Box,
  type GeoPoint,
  SHARE_CANVAS_HEIGHT,
  SHARE_CANVAS_WIDTH,
  type ShareDrawOptions,
} from '../types'

export const MARGIN_X = 60
export const CONTENT_WIDTH = SHARE_CANVAS_WIDTH - (MARGIN_X * 2)

export interface TrackMetrics {
  lineWidth: number;
  dotRadius: number;
  padding: number;
}

export const TRACK_METRICS: TrackMetrics = {
  lineWidth: 12,
  dotRadius: 20,
  padding: 32,
}
export const THUMBNAIL_TRACK_METRICS: TrackMetrics = {
  lineWidth: 7,
  dotRadius: 11,
  padding: 18,
}

export function textFont(options: ShareDrawOptions, weight: number, size: number): string {
  return `${weight} ${size}px ${options.fonts.text}`
}

export function monoFont(options: ShareDrawOptions, size: number): string {
  return `700 ${size}px ${options.fonts.numeric}`
}

export function drawTrack(
  ctx: CanvasRenderingContext2D,
  trackPoints: GeoPoint[],
  box: Box,
  options: ShareDrawOptions,
  metrics: TrackMetrics = TRACK_METRICS,
) {
  const points = projectTrack(trackPoints, box, metrics.padding)
  if (points.length === 0) {
    return
  }

  ctx.save()
  ctx.strokeStyle = options.trackColor
  ctx.fillStyle = options.trackColor
  ctx.lineWidth = metrics.lineWidth
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  if (points.length > 1) {
    ctx.beginPath()
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
    ctx.stroke()
  }

  const start = points[0]
  ctx.beginPath()
  ctx.arc(start.x, start.y, metrics.dotRadius, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

const STAT_VALUE_BASE_SIZE = 104
const STAT_VALUE_MIN_SIZE = 40
const STAT_COLUMN_GAP = 12
const UNIT_SIZE_RATIO = 0.5
const UNIT_MIN_SIZE = 30
const VALUE_CAP_RATIO = 0.78
const LABEL_SIZE = 34
const LABEL_OFFSET = 56
const LABEL_GAP = 26
const TEXT_DESCENT = 10
const TITLE_BLOCK_HEIGHT = 60
const TITLE_BASELINE_OFFSET = 52
export const BLOCK_GAP = 60

export function unitSize(valueSize: number): number {
  return Math.max(Math.round(valueSize * UNIT_SIZE_RATIO), UNIT_MIN_SIZE)
}

interface StatValue {
  value: string;
  unit?: string;
}

/** One shared value font size so every cell fits its width and all cells look consistent. */
export function fitStatValueSize(
  ctx: CanvasRenderingContext2D,
  options: ShareDrawOptions,
  items: StatValue[],
  cellWidth: number,
  sizes: { base?: number; min?: number; } = {},
): number {
  return fitSharedFontSize(
    items,
    cellWidth - STAT_COLUMN_GAP,
    sizes.base ?? STAT_VALUE_BASE_SIZE,
    sizes.min ?? STAT_VALUE_MIN_SIZE,
    ({ value, unit }, size) => {
      ctx.font = monoFont(options, size)
      const valueWidth = ctx.measureText(value).width
      ctx.font = monoFont(options, unitSize(size))
      return valueWidth + (unit ? ctx.measureText(` ${unit}`).width : 0)
    },
  )
}

function drawValueWithUnit(
  ctx: CanvasRenderingContext2D,
  options: ShareDrawOptions,
  { centerX, baselineY, value, unit, valueSize, align }: StatValue & {
    centerX: number;
    baselineY: number;
    valueSize: number;
    align?: StatAlign;
  },
) {
  ctx.textAlign = 'left'
  ctx.font = monoFont(options, valueSize)
  const valueWidth = ctx.measureText(value).width
  ctx.font = monoFont(options, unitSize(valueSize))
  const unitWidth = unit ? ctx.measureText(` ${unit}`).width : 0
  const startX = align === 'left' ? centerX : centerX - ((valueWidth + unitWidth) / 2)

  ctx.font = monoFont(options, valueSize)
  ctx.fillText(value, startX, baselineY)
  if (unit) {
    ctx.font = monoFont(options, unitSize(valueSize))
    ctx.fillText(` ${unit}`, startX + valueWidth, baselineY)
  }
}

export type StatAlign = 'center' | 'left'

interface StatCell extends StatValue {
  /** Anchor x: the cell center, or the left edge when `align` is 'left'. */
  align?: StatAlign;
  centerX: number;
  baselineY: number;
  label: string;
  valueSize: number;
}

/** Big value with a small label below it. */
export function drawStatColumn(ctx: CanvasRenderingContext2D, options: ShareDrawOptions, cell: StatCell) {
  ctx.save()
  ctx.fillStyle = options.textColor
  ctx.textBaseline = 'alphabetic'
  drawValueWithUnit(ctx, options, cell)
  ctx.globalAlpha = 0.85
  ctx.textAlign = 'center'
  ctx.font = textFont(options, 500, LABEL_SIZE)
  ctx.fillText(cell.label, cell.centerX, cell.baselineY + LABEL_OFFSET)
  ctx.restore()
}

/** Small label above a big value. */
export function drawStackedStat(ctx: CanvasRenderingContext2D, options: ShareDrawOptions, cell: StatCell) {
  ctx.save()
  ctx.fillStyle = options.textColor
  ctx.textBaseline = 'alphabetic'
  drawValueWithUnit(ctx, options, cell)
  ctx.globalAlpha = 0.85
  ctx.textAlign = cell.align === 'left' ? 'left' : 'center'
  ctx.font = textFont(options, 500, LABEL_SIZE)
  ctx.fillText(cell.label, cell.centerX, cell.baselineY - (cell.valueSize * VALUE_CAP_RATIO) - LABEL_GAP)
  ctx.restore()
}

export function drawCenteredText(
  ctx: CanvasRenderingContext2D,
  options: ShareDrawOptions,
  text: string,
  y: number,
  font: string,
  alpha = 1,
) {
  ctx.save()
  ctx.fillStyle = options.textColor
  ctx.globalAlpha = alpha
  ctx.font = font
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  const fitted = truncateText(text, CONTENT_WIDTH, value => ctx.measureText(value).width)
  ctx.fillText(fitted, SHARE_CANVAS_WIDTH / 2, y)
  ctx.restore()
}


/** A vertically stackable piece of a template; `draw` receives the block's top y. */
export interface Block {
  height: number;
  draw: (y: number) => void;
  /** Gap below this block; defaults to BLOCK_GAP. */
  gapAfter?: number;
}

/** Stacks the blocks by their real heights and centers the whole group on the canvas. */
export function drawStack(blocks: Block[], defaultGap = BLOCK_GAP, top?: number) {
  const gaps = blocks.slice(0, -1).map(block => block.gapAfter ?? defaultGap)
  const heights = blocks.map(block => block.height)
  const tops = top === undefined
    ? stackBlocks(heights, gaps, SHARE_CANVAS_HEIGHT)
    : stackFromTop(heights, gaps, top)
  blocks.forEach((block, i) => block.draw(tops[i]))
}

export function titleBlock(ctx: CanvasRenderingContext2D, options: ShareDrawOptions, size = 52, gapAfter = 70): Block[] {
  if (!options.title) {
    return []
  }
  const title = options.title
  return [{
    height: TITLE_BLOCK_HEIGHT,
    gapAfter,
    draw: y => drawCenteredText(ctx, options, title, y + TITLE_BASELINE_OFFSET, textFont(options, 700, size)),
  }]
}

/** Track scaled to fit `maxHeight`; the block is exactly as tall as the visible track. */
export function trackBlock(
  ctx: CanvasRenderingContext2D,
  trackPoints: GeoPoint[],
  maxHeight: number,
  options: ShareDrawOptions,
): Block {
  const size = measureTrack(trackPoints, CONTENT_WIDTH, maxHeight, TRACK_METRICS.padding)
  return {
    height: size.height,
    draw: y => drawTrack(ctx, trackPoints, {
      x: MARGIN_X + ((CONTENT_WIDTH - size.width) / 2),
      y,
      width: size.width,
      height: size.height,
    }, options),
  }
}

/** A row of value-over-label cells sharing one baseline. */
export function statRowBlock(
  ctx: CanvasRenderingContext2D,
  options: ShareDrawOptions,
  cells: (StatValue & { label: string; })[],
  centers: number[],
  valueSize: number,
): Block {
  const capHeight = Math.round(valueSize * VALUE_CAP_RATIO)
  return {
    height: capHeight + LABEL_OFFSET + TEXT_DESCENT,
    draw: y => cells.forEach((cell, i) => drawStatColumn(ctx, options, {
      ...cell,
      centerX: centers[i],
      baselineY: y + capHeight,
      valueSize,
    })),
  }
}

/** One label-over-value cell. */
export function stackedStatBlock(
  ctx: CanvasRenderingContext2D,
  options: ShareDrawOptions,
  cell: StatValue & { label: string; },
  centerX: number,
  valueSize: number,
  align?: StatAlign,
): Block {
  const aboveBaseline = Math.round(valueSize * VALUE_CAP_RATIO) + LABEL_GAP + LABEL_SIZE
  return {
    height: aboveBaseline + TEXT_DESCENT,
    draw: y => drawStackedStat(ctx, options, {
      ...cell,
      centerX,
      baselineY: y + aboveBaseline,
      valueSize,
      align,
    }),
  }
}

const SHADOW_ALPHA = 0.6
const SHADOW_BLUR = 10
const SHADOW_OFFSET_Y = 2

/** Draws the block's text with a soft contrast-colored shadow (shadow blur ignores the transform). */
export function withTextShadow(ctx: CanvasRenderingContext2D, options: ShareDrawOptions, block: Block): Block {
  return {
    ...block,
    draw: (y) => {
      ctx.save()
      const scale = ctx.getTransform().a
      ctx.shadowColor = withAlpha(options.shadowColor, SHADOW_ALPHA)
      ctx.shadowBlur = SHADOW_BLUR * scale
      ctx.shadowOffsetY = SHADOW_OFFSET_Y * scale
      block.draw(y)
      ctx.restore()
    },
  }
}

/** Left-aligned title line at the content margin. */
export function leftTitleBlock(ctx: CanvasRenderingContext2D, options: ShareDrawOptions, gapAfter = 50): Block[] {
  if (!options.title) {
    return []
  }
  const title = options.title
  return [{
    height: TITLE_BLOCK_HEIGHT,
    gapAfter,
    draw: (y) => {
      ctx.save()
      ctx.fillStyle = options.textColor
      ctx.font = textFont(options, 700, 52)
      ctx.textAlign = 'left'
      ctx.textBaseline = 'alphabetic'
      const fitted = truncateText(title, CONTENT_WIDTH, value => ctx.measureText(value).width)
      ctx.fillText(fitted, MARGIN_X, y + TITLE_BASELINE_OFFSET)
      ctx.restore()
    },
  }]
}
