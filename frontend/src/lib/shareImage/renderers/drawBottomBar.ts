import { fitFontSize, formatShareDistanceKm, formatShareDuration, formatShareMeters, truncateText } from '../format'
import { measureTrack } from '../projection'
import { SHARE_CANVAS_HEIGHT, SHARE_CANVAS_WIDTH, type ShareDrawOptions, type ShareRenderData } from '../types'
import {
  CONTENT_WIDTH,
  drawTrack,
  MARGIN_X,
  monoFont,
  textFont,
  THUMBNAIL_TRACK_METRICS,
  unitSize,
} from './common'

const BOTTOM_SAFE_MARGIN = 120
const THUMBNAIL_SIZE = 180
const THUMBNAIL_GAP = 40
const TITLE_SIZE = 48
const TITLE_STATS_GAP = 20
const STATS_BASE_SIZE = 64
const STATS_MIN_SIZE = 30
const SEPARATOR = '  ·  '
const DESCENT_RATIO = 0.25

interface Segment {
  value: string;
  unit?: string;
}

function buildSegments(data: ShareRenderData): Segment[] {
  const { stats } = data
  const segments: Segment[] = []
  if (stats.distanceKm > 0) {
    segments.push({
      value: formatShareDistanceKm(stats.distanceKm),
      unit: 'km' 
    })
  }
  if (stats.ascentM > 0) {
    segments.push({
      value: `+${formatShareMeters(stats.ascentM)}`,
      unit: 'm' 
    })
  }
  if (stats.durationSec > 0) {
    segments.push({ value: formatShareDuration(stats.durationSec) })
  }
  return segments
}

function measureSegments(ctx: CanvasRenderingContext2D, options: ShareDrawOptions, segments: Segment[], size: number) {
  let width = 0
  segments.forEach((segment, i) => {
    if (i > 0) {
      ctx.font = monoFont(options, size)
      width += ctx.measureText(SEPARATOR).width
    }
    ctx.font = monoFont(options, size)
    width += ctx.measureText(segment.value).width
    if (segment.unit) {
      ctx.font = monoFont(options, unitSize(size))
      width += ctx.measureText(` ${segment.unit}`).width
    }
  })
  return width
}

function drawSegments(
  ctx: CanvasRenderingContext2D,
  options: ShareDrawOptions,
  segments: Segment[],
  size: number,
  x: number,
  baselineY: number,
) {
  let cursor = x
  const put = (text: string, fontSize: number, alpha: number) => {
    ctx.globalAlpha = alpha
    ctx.font = monoFont(options, fontSize)
    ctx.fillText(text, cursor, baselineY)
    cursor += ctx.measureText(text).width
  }
  segments.forEach((segment, i) => {
    if (i > 0) {
      put(SEPARATOR, size, 0.6)
    }
    put(segment.value, size, 1)
    if (segment.unit) {
      put(` ${segment.unit}`, unitSize(size), 0.85)
    }
  })
}

/** Everything sits in the bottom strip: optional thumbnail on the left, title and one stats line beside it. */
export function drawBottomBar(ctx: CanvasRenderingContext2D, data: ShareRenderData, options: ShareDrawOptions) {
  const segments = buildSegments(data)
  const hasTrack = data.trackPoints.length >= 2
  const textX = hasTrack ? MARGIN_X + THUMBNAIL_SIZE + THUMBNAIL_GAP : MARGIN_X
  const textWidth = SHARE_CANVAS_WIDTH - MARGIN_X - textX
  const statsSize = fitFontSize('', textWidth, STATS_BASE_SIZE, STATS_MIN_SIZE, (_, size) => measureSegments(ctx, options, segments, size))

  const titleHeight = options.title ? TITLE_SIZE + TITLE_STATS_GAP : 0
  const textHeight = titleHeight + statsSize
  const groupHeight = hasTrack ? Math.max(THUMBNAIL_SIZE, textHeight) : textHeight
  const groupTop = SHARE_CANVAS_HEIGHT - BOTTOM_SAFE_MARGIN - groupHeight
  const textTop = groupTop + ((groupHeight - textHeight) / 2)

  if (hasTrack) {
    const metrics = THUMBNAIL_TRACK_METRICS
    const size = measureTrack(data.trackPoints, THUMBNAIL_SIZE, THUMBNAIL_SIZE, metrics.padding)
    drawTrack(ctx, data.trackPoints, {
      x: MARGIN_X + ((THUMBNAIL_SIZE - size.width) / 2),
      y: groupTop + ((groupHeight - size.height) / 2),
      width: size.width,
      height: size.height,
    }, options, metrics)
  }

  ctx.save()
  ctx.fillStyle = options.textColor
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  const align = hasTrack ? 0 : (CONTENT_WIDTH - Math.min(textWidth, measureSegments(ctx, options, segments, statsSize))) / 2

  if (options.title) {
    ctx.font = textFont(options, 700, TITLE_SIZE)
    const fitted = truncateText(options.title, textWidth, value => ctx.measureText(value).width)
    const titleWidth = ctx.measureText(fitted).width
    const titleX = hasTrack ? textX : MARGIN_X + ((CONTENT_WIDTH - titleWidth) / 2)
    ctx.fillText(fitted, titleX, textTop + (TITLE_SIZE * (1 - DESCENT_RATIO)))
  }
  drawSegments(ctx, options, segments, statsSize, textX + align, textTop + textHeight - (statsSize * DESCENT_RATIO))
  ctx.restore()
}
