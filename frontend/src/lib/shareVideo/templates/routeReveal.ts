import type { StatLayer } from '../liveStats'
import { MAX_SELECTED_STATS } from '../statSelection'
import type { ShareVideoOptions, VideoContext2D, VideoTemplate } from '../types'
import { fillFixedTextRight, measureFixedText } from './fixedWidthText'
import {
  createRouteAnimationRenderer,
  type KeyedStatItem,
  ROUTE_VIDEO_DURATION,
  ROUTE_VIDEO_FPS,
  ROUTE_VIDEO_SIZE,
  ROUTE_VIDEO_WIDTH,
  STATS_AREA_HEIGHT,
  type StatsBlockFactory,
} from './routeAnimation'
import { blendWidth, toReservation } from './statReservation'

const STAT_ROW_HEIGHT = 160
const VALUE_SIZE = 88
const UNIT_SIZE = 44
const LABEL_SIZE = 34
// Label sits above the value; the label→value gap is kept smaller than the gap between rows so each pair reads as one.
const LABEL_BASELINE = LABEL_SIZE
const VALUE_BASELINE = 116

function drawStat(
  ctx: VideoContext2D,
  options: ShareVideoOptions,
  layers: StatLayer[],
  stat: KeyedStatItem,
  layoutBlend: number,
  centerX: number,
  rowTop: number,
) {
  const { item } = stat
  const reserve = stat.reserve ?? toReservation(item)
  const baseline = rowTop + VALUE_BASELINE
  ctx.save()
  ctx.fillStyle = options.textColor
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  // While travelling the value slot and unit width are reserved for the widest text, so the group never
  // moves; over the pop they shrink to the final value's real width (the static layout).
  ctx.font = `700 ${VALUE_SIZE}px ${options.fonts.numeric}`
  const slotWidth = blendWidth(measureFixedText(ctx, reserve.value), ctx.measureText(item.value).width, layoutBlend)
  ctx.font = `700 ${UNIT_SIZE}px ${options.fonts.numeric}`
  const unitWidth = blendWidth(
    reserve.unit ? ctx.measureText(` ${reserve.unit}`).width : 0,
    item.unit ? ctx.measureText(` ${item.unit}`).width : 0,
    layoutBlend,
  )
  const startX = centerX - ((slotWidth + unitWidth) / 2)
  for (const { item: shown, alpha, fixedDigits } of layers) {
    ctx.save()
    ctx.globalAlpha *= alpha
    ctx.font = `700 ${VALUE_SIZE}px ${options.fonts.numeric}`
    if (fixedDigits) {
      fillFixedTextRight(ctx, shown.value, startX + slotWidth, baseline)
    } else {
      ctx.fillText(shown.value, startX + (slotWidth - ctx.measureText(shown.value).width), baseline)
    }
    if (shown.unit) {
      ctx.font = `700 ${UNIT_SIZE}px ${options.fonts.numeric}`
      ctx.fillText(` ${shown.unit}`, startX + slotWidth, baseline)
    }
    ctx.restore()
    ctx.save()
    ctx.globalAlpha = 0.85 * alpha
    ctx.textAlign = 'center'
    ctx.font = `500 ${LABEL_SIZE}px ${options.fonts.text}`
    ctx.fillText(shown.label, centerX, rowTop + LABEL_BASELINE)
    ctx.restore()
  }
  ctx.restore()
}

// Ink extents inside a row: label cap top .. value baseline.
const FIRST_INK_OFFSET = LABEL_BASELINE - Math.round(LABEL_SIZE * 0.72)

/** Centred vertical list of value + unit over label. */
export const createStatsBlock: StatsBlockFactory = (stats, options) => {
  // Rows shrink (down from STAT_ROW_HEIGHT) so four stats still fit the stats area.
  const rowHeight = stats.length === 0 ? STAT_ROW_HEIGHT : Math.min(STAT_ROW_HEIGHT, STATS_AREA_HEIGHT / stats.length)
  return {
    height: stats.length === 0 ? 0 : ((stats.length - 1) * rowHeight) + VALUE_BASELINE - FIRST_INK_OFFSET,
    draw(ctx, top, layers, layoutBlend = 1) {
      stats.forEach((stat, i) => {
        drawStat(
          ctx,
          options,
          layers?.[i] ?? [{
            item: stat.item,
            alpha: 1 
          }],
          stat,
          layoutBlend,
          ROUTE_VIDEO_WIDTH / 2,
          top - FIRST_INK_OFFSET + (i * rowHeight),
        )
      })
    },
  }
}

export const routeRevealTemplate: VideoTemplate = {
  id: 'routeReveal',
  size: ROUTE_VIDEO_SIZE,
  fps: ROUTE_VIDEO_FPS,
  duration: ROUTE_VIDEO_DURATION,
  requirements: ['track'],
  showsText: true,
  maxStats: MAX_SELECTED_STATS,
  supportsTrackPosition: false,
  supportsBackground: true,
  supportsCameraDistance: false,
  createRenderer: (data, options) => createRouteAnimationRenderer(data, options, { createStatsBlock }),
}
