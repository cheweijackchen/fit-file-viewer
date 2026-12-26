import { MAX_SELECTED_STATS } from '../statSelection'
import type { VideoContext2D, VideoTemplate } from '../types'
import { fillFixedTextRight, measureFixedText } from './fixedWidthText'
import {
  createRouteAnimationRenderer,
  ROUTE_VIDEO_DURATION,
  ROUTE_VIDEO_FPS,
  ROUTE_VIDEO_SIZE,
  ROUTE_VIDEO_WIDTH,
  fitStatGroups,
  type StatsBlockFactory,
} from './routeAnimation'
import { createStatIconPaths, drawStatIcon } from './statIcons'
import { blendWidth, toReservation } from './statReservation'

const VALUE_SIZE = 88
const UNIT_SIZE = 44
const LABEL_SIZE = 32
const LABEL_OFFSET = 50
// Cap height of the numeric font is ~0.73em; the icon spans value cap top → label baseline.
const VALUE_CAP_HEIGHT = Math.round(VALUE_SIZE * 0.73)
const STACK_HEIGHT = VALUE_CAP_HEIGHT + LABEL_OFFSET
// The group's ink also includes what CJK labels draw below their baseline.
const GROUP_HEIGHT = STACK_HEIGHT + Math.round(LABEL_SIZE * 0.12)
const ICON_SIZE = 108
const ICON_GAP = 36
const ICON_STROKE_SCALE = 1.2
const LABEL_ALPHA = 0.85

/** Left-aligned rows of icon + (value unit / LABEL), the whole block centred as a group. */
export const createStatsBlock: StatsBlockFactory = (stats, options) => {
  const { scale, pitch, height } = fitStatGroups(stats.length, GROUP_HEIGHT)
  const valueFont = `700 ${VALUE_SIZE * scale}px ${options.fonts.numeric}`
  const unitFont = `700 ${UNIT_SIZE * scale}px ${options.fonts.numeric}`
  const labelFont = `500 ${LABEL_SIZE * scale}px ${options.fonts.text}`
  const iconSize = ICON_SIZE * scale
  const iconSpace = (ICON_SIZE + ICON_GAP) * scale
  const stackHeight = STACK_HEIGHT * scale
  const icons = stats.map(({ key }) => createStatIconPaths(key))

  // While travelling the text is measured on the widest text each stat can show, so the block (and its
  // left edge) never moves; over the pop it shrinks to the final values' real widths (the static layout).
  function measureRow(ctx: VideoContext2D, index: number, layoutBlend: number) {
    const { item, reserve } = stats[index]
    const reserved = reserve ?? toReservation(item)
    ctx.font = valueFont
    const valueWidth = blendWidth(measureFixedText(ctx, reserved.value), ctx.measureText(item.value).width, layoutBlend)
    ctx.font = unitFont
    const unitWidth = blendWidth(
      reserved.unit ? ctx.measureText(` ${reserved.unit}`).width : 0,
      item.unit ? ctx.measureText(` ${item.unit}`).width : 0,
      layoutBlend,
    )
    ctx.font = labelFont
    const labelWidth = blendWidth(
      ctx.measureText(reserved.label.toUpperCase()).width,
      ctx.measureText(item.label.toUpperCase()).width,
      layoutBlend,
    )
    return {
      valueWidth,
      textWidth: Math.max(valueWidth + unitWidth, labelWidth),
    }
  }

  return {
    height,
    draw(ctx, top, layers, layoutBlend = 1) {
      if (stats.length === 0) {
        return
      }
      ctx.save()
      ctx.textBaseline = 'alphabetic'
      ctx.textAlign = 'left'
      const rows = stats.map((_, i) => measureRow(ctx, i, layoutBlend))
      const blockWidth = iconSpace + Math.max(...rows.map(row => row.textWidth))
      const left = (ROUTE_VIDEO_WIDTH - blockWidth) / 2
      const textLeft = left + iconSpace

      stats.forEach(({ item }, i) => {
        const stackTop = top + (i * pitch)
        const rowCenterY = stackTop + (stackHeight / 2)
        const baseline = stackTop + (VALUE_CAP_HEIGHT * scale)
        const valueRight = textLeft + rows[i].valueWidth
        drawStatIcon(ctx, icons[i], left, rowCenterY - (iconSize / 2), iconSize, options.trackColor, ICON_STROKE_SCALE)

        for (const { item: shown, alpha, fixedDigits } of layers?.[i] ?? [{
          item,
          alpha: 1 
        }]) {
          ctx.save()
          ctx.globalAlpha *= alpha
          ctx.fillStyle = options.textColor
          ctx.font = valueFont
          if (fixedDigits) {
            fillFixedTextRight(ctx, shown.value, valueRight, baseline)
          } else {
            ctx.fillText(shown.value, textLeft + (rows[i].valueWidth - ctx.measureText(shown.value).width), baseline)
          }
          if (shown.unit) {
            ctx.font = unitFont
            ctx.fillText(` ${shown.unit}`, valueRight, baseline)
          }
          ctx.globalAlpha *= LABEL_ALPHA
          ctx.font = labelFont
          ctx.fillText(shown.label.toUpperCase(), textLeft, baseline + (LABEL_OFFSET * scale))
          ctx.restore()
        }
      })
      ctx.restore()
    },
  }
}

export const routeRevealIconsTemplate: VideoTemplate = {
  id: 'routeRevealIcons',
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
