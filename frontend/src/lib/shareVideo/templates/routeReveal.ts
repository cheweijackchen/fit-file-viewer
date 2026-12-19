import type { StatItem } from '../../shareImage/statItems'
import type { ShareVideoOptions, VideoContext2D, VideoTemplate } from '../types'
import {
  createRouteAnimationRenderer,
  ROUTE_VIDEO_DURATION,
  ROUTE_VIDEO_FPS,
  ROUTE_VIDEO_SIZE,
  ROUTE_VIDEO_WIDTH,
  STATS_AREA_HEIGHT,
  type StatsBlockFactory,
} from './routeAnimation'

const STAT_ROW_HEIGHT = 160
const VALUE_SIZE = 88
const UNIT_SIZE = 44
const LABEL_SIZE = 34
// Label sits above the value; the label→value gap is kept smaller than the gap between rows so each pair reads as one.
const LABEL_BASELINE = LABEL_SIZE
const VALUE_BASELINE = 116

function drawStat(ctx: VideoContext2D, options: ShareVideoOptions, item: StatItem, centerX: number, rowTop: number) {
  const baseline = rowTop + VALUE_BASELINE
  ctx.save()
  ctx.fillStyle = options.textColor
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.font = `700 ${VALUE_SIZE}px ${options.fonts.numeric}`
  const valueWidth = ctx.measureText(item.value).width
  const unitText = item.unit ? ` ${item.unit}` : ''
  ctx.font = `700 ${UNIT_SIZE}px ${options.fonts.numeric}`
  const unitWidth = unitText ? ctx.measureText(unitText).width : 0
  const startX = centerX - ((valueWidth + unitWidth) / 2)
  ctx.font = `700 ${VALUE_SIZE}px ${options.fonts.numeric}`
  ctx.fillText(item.value, startX, baseline)
  if (unitText) {
    ctx.font = `700 ${UNIT_SIZE}px ${options.fonts.numeric}`
    ctx.fillText(unitText, startX + valueWidth, baseline)
  }
  ctx.globalAlpha = 0.85
  ctx.textAlign = 'center'
  ctx.font = `500 ${LABEL_SIZE}px ${options.fonts.text}`
  ctx.fillText(item.label, centerX, rowTop + LABEL_BASELINE)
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
    draw(ctx, top) {
      stats.forEach(({ item }, i) => {
        drawStat(ctx, options, item, ROUTE_VIDEO_WIDTH / 2, top - FIRST_INK_OFFSET + (i * rowHeight))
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
  createRenderer: (data, options) => createRouteAnimationRenderer(data, options, { createStatsBlock }),
}
