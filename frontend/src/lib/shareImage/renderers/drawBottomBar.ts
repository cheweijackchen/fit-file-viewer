import { fitFontSize, truncateText } from '../format'
import { measureTrack } from '../projection'
import { buildStatSegments, type StatSegment } from '../summary'
import { LANDSCAPE_CANVAS_HEIGHT, LANDSCAPE_CANVAS_WIDTH, SHARE_CANVAS_HEIGHT, SHARE_CANVAS_WIDTH, type ShareDrawOptions, type ShareRenderData } from '../types'
import {
  drawTrack,
  MARGIN_X,
  monoFont,
  textFont,
  THUMBNAIL_TRACK_METRICS,
  unitSize,
} from './common'

interface BarLayout {
  width: number;
  height: number;
  marginX: number;
  bottomMargin: number;
  thumbnailSize: number;
  thumbnailGap: number;
  titleSize: number;
  statsBaseSize: number;
}

const PORTRAIT_LAYOUT: BarLayout = {
  width: SHARE_CANVAS_WIDTH,
  height: SHARE_CANVAS_HEIGHT,
  marginX: MARGIN_X,
  bottomMargin: 120,
  thumbnailSize: 180,
  thumbnailGap: 40,
  titleSize: 48,
  statsBaseSize: 64,
}

// The wide canvas leaves room to scale everything up.
const LANDSCAPE_LAYOUT: BarLayout = {
  width: LANDSCAPE_CANVAS_WIDTH,
  height: LANDSCAPE_CANVAS_HEIGHT,
  marginX: 80,
  bottomMargin: 80,
  thumbnailSize: 300,
  thumbnailGap: 56,
  titleSize: 72,
  statsBaseSize: 64,
}

const TITLE_STATS_GAP_RATIO = 0.4
const STATS_MIN_SIZE = 30
const SEPARATOR = '  ·  '
const DESCENT_RATIO = 0.25

function buildSegments(data: ShareRenderData): StatSegment[] {
  return buildStatSegments(data.stats)
}

function measureSegments(ctx: CanvasRenderingContext2D, options: ShareDrawOptions, segments: StatSegment[], size: number) {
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
  segments: StatSegment[],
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

function drawBar(ctx: CanvasRenderingContext2D, data: ShareRenderData, options: ShareDrawOptions, layout: BarLayout) {
  const segments = buildSegments(data)
  const hasTrack = data.trackPoints.length >= 2
  const { thumbnailSize, titleSize, marginX } = layout
  const contentWidth = layout.width - (marginX * 2)
  const textX = hasTrack ? marginX + thumbnailSize + layout.thumbnailGap : marginX
  const textWidth = layout.width - marginX - textX
  const statsSize = fitFontSize('', textWidth, layout.statsBaseSize, STATS_MIN_SIZE, (_, size) => measureSegments(ctx, options, segments, size))

  const titleHeight = options.title ? titleSize + Math.round(titleSize * TITLE_STATS_GAP_RATIO) : 0
  const textHeight = titleHeight + statsSize
  const groupHeight = hasTrack ? Math.max(thumbnailSize, textHeight) : textHeight
  const groupTop = layout.height - layout.bottomMargin - groupHeight
  const textTop = groupTop + ((groupHeight - textHeight) / 2)

  if (hasTrack) {
    const scale = thumbnailSize / PORTRAIT_LAYOUT.thumbnailSize
    const metrics = {
      lineWidth: THUMBNAIL_TRACK_METRICS.lineWidth * scale,
      dotRadius: THUMBNAIL_TRACK_METRICS.dotRadius * scale,
      padding: THUMBNAIL_TRACK_METRICS.padding * scale,
    }
    const size = measureTrack(data.trackPoints, thumbnailSize, thumbnailSize, metrics.padding)
    drawTrack(ctx, data.trackPoints, {
      x: marginX + ((thumbnailSize - size.width) / 2),
      y: groupTop + ((groupHeight - size.height) / 2),
      width: size.width,
      height: size.height,
    }, options, metrics)
  }

  ctx.save()
  ctx.fillStyle = options.textColor
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  const align = hasTrack ? 0 : (contentWidth - Math.min(textWidth, measureSegments(ctx, options, segments, statsSize))) / 2

  if (options.title) {
    ctx.font = textFont(options, 700, titleSize)
    const fitted = truncateText(options.title, textWidth, value => ctx.measureText(value).width)
    const titleWidth = ctx.measureText(fitted).width
    const titleX = hasTrack ? textX : marginX + ((contentWidth - titleWidth) / 2)
    ctx.fillText(fitted, titleX, textTop + (titleSize * (1 - DESCENT_RATIO)))
  }
  drawSegments(ctx, options, segments, statsSize, textX + align, textTop + textHeight - (statsSize * DESCENT_RATIO))
  ctx.restore()
}

/** Everything sits in the bottom strip: optional thumbnail on the left, title and one stats line beside it. */
export function drawBottomBar(ctx: CanvasRenderingContext2D, data: ShareRenderData, options: ShareDrawOptions) {
  drawBar(ctx, data, options, PORTRAIT_LAYOUT)
}

/** The same strip on a 1920×1080 canvas, scaled up to use the extra width. */
export function drawBottomBarLandscape(ctx: CanvasRenderingContext2D, data: ShareRenderData, options: ShareDrawOptions) {
  drawBar(ctx, data, options, LANDSCAPE_LAYOUT)
}
