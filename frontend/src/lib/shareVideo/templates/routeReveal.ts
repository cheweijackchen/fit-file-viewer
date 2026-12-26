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
  fitStatGroups,
  type StatsBlockFactory,
} from './routeAnimation'
import { blendWidth, toReservation } from './statReservation'

const VALUE_SIZE = 88
const UNIT_SIZE = 44
const LABEL_SIZE = 34
// Label sits above the value; the label→value gap is far smaller than the gap between groups so each pair reads as one.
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
  scale: number,
) {
  const { item } = stat
  const reserve = stat.reserve ?? toReservation(item)
  const baseline = rowTop + (VALUE_BASELINE * scale)
  const valueFont = `700 ${VALUE_SIZE * scale}px ${options.fonts.numeric}`
  const unitFont = `700 ${UNIT_SIZE * scale}px ${options.fonts.numeric}`
  ctx.save()
  ctx.fillStyle = options.textColor
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  // While travelling the value slot and unit width are reserved for the widest text, so the group never
  // moves; over the pop they shrink to the final value's real width (the static layout).
  ctx.font = valueFont
  const slotWidth = blendWidth(measureFixedText(ctx, reserve.value), ctx.measureText(item.value).width, layoutBlend)
  ctx.font = unitFont
  const unitWidth = blendWidth(
    reserve.unit ? ctx.measureText(` ${reserve.unit}`).width : 0,
    item.unit ? ctx.measureText(` ${item.unit}`).width : 0,
    layoutBlend,
  )
  const startX = centerX - ((slotWidth + unitWidth) / 2)
  for (const { item: shown, alpha, fixedDigits } of layers) {
    ctx.save()
    ctx.globalAlpha *= alpha
    ctx.font = valueFont
    if (fixedDigits) {
      fillFixedTextRight(ctx, shown.value, startX + slotWidth, baseline)
    } else {
      ctx.fillText(shown.value, startX + (slotWidth - ctx.measureText(shown.value).width), baseline)
    }
    if (shown.unit) {
      ctx.font = unitFont
      ctx.fillText(` ${shown.unit}`, startX + slotWidth, baseline)
    }
    ctx.restore()
    ctx.save()
    ctx.globalAlpha = 0.85 * alpha
    ctx.textAlign = 'center'
    ctx.font = `500 ${LABEL_SIZE * scale}px ${options.fonts.text}`
    ctx.fillText(shown.label, centerX, rowTop + (LABEL_BASELINE * scale))
    ctx.restore()
  }
  ctx.restore()
}

// Ink extents of a group: label top (CJK labels reach higher than Latin capitals) .. value baseline.
const FIRST_INK_OFFSET = LABEL_BASELINE - Math.round(LABEL_SIZE * 0.86)
const GROUP_HEIGHT = VALUE_BASELINE - FIRST_INK_OFFSET

/** Centred vertical list of value + unit over label. */
export const createStatsBlock: StatsBlockFactory = (stats, options) => {
  const { scale, pitch, height } = fitStatGroups(stats.length, GROUP_HEIGHT)
  return {
    height,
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
          top - (FIRST_INK_OFFSET * scale) + (i * pitch),
          scale,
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
