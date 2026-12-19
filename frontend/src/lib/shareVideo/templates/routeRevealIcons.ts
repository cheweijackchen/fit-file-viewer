import type { VideoContext2D, VideoTemplate } from '../types'
import {
  createRouteAnimationRenderer,
  ROUTE_VIDEO_DURATION,
  ROUTE_VIDEO_FPS,
  ROUTE_VIDEO_SIZE,
  ROUTE_VIDEO_WIDTH,
  STATS_AREA_HEIGHT,
  STATS_AREA_TOP,
  type StatsBlockFactory,
} from './routeAnimation'
import { createStatIconPaths, drawStatIcon } from './statIcons'

const MAX_ROW_HEIGHT = 200
const VALUE_SIZE = 88
const UNIT_SIZE = 44
const LABEL_SIZE = 32
const LABEL_OFFSET = 54
// Cap height of the numeric font is ~0.7em; the icon spans value cap top → label baseline.
const VALUE_CAP_HEIGHT = Math.round(VALUE_SIZE * 0.7)
const STACK_HEIGHT = VALUE_CAP_HEIGHT + LABEL_OFFSET
const ICON_SIZE = 108
const ICON_GAP = 36
const ICON_STROKE_SCALE = 1.2
const LABEL_ALPHA = 0.85

/** Left-aligned rows of icon + (value unit / LABEL), the whole block centred as a group. */
const createStatsBlock: StatsBlockFactory = (stats, options) => {
  const rowHeight = stats.length === 0 ? MAX_ROW_HEIGHT : Math.min(MAX_ROW_HEIGHT, STATS_AREA_HEIGHT / stats.length)
  const blockHeight = stats.length * rowHeight
  const blockTop = STATS_AREA_TOP + Math.max(0, (STATS_AREA_HEIGHT - blockHeight) / 2)
  const icons = stats.map(({ key }) => createStatIconPaths(key))

  function measureRow(ctx: VideoContext2D, index: number) {
    const { item } = stats[index]
    ctx.font = `700 ${VALUE_SIZE}px ${options.fonts.numeric}`
    const valueWidth = ctx.measureText(item.value).width
    const unitText = item.unit ? ` ${item.unit}` : ''
    ctx.font = `700 ${UNIT_SIZE}px ${options.fonts.numeric}`
    const unitWidth = unitText ? ctx.measureText(unitText).width : 0
    ctx.font = `500 ${LABEL_SIZE}px ${options.fonts.text}`
    const labelWidth = ctx.measureText(item.label.toUpperCase()).width
    return {
      valueWidth,
      unitText,
      textWidth: Math.max(valueWidth + unitWidth, labelWidth),
    }
  }

  return {
    center: {
      x: ROUTE_VIDEO_WIDTH / 2,
      y: blockTop + (blockHeight / 2),
    },
    draw(ctx) {
      if (stats.length === 0) {
        return
      }
      ctx.save()
      ctx.textBaseline = 'alphabetic'
      ctx.textAlign = 'left'
      const rows = stats.map((_, i) => measureRow(ctx, i))
      const blockWidth = ICON_SIZE + ICON_GAP + Math.max(...rows.map(row => row.textWidth))
      const left = (ROUTE_VIDEO_WIDTH - blockWidth) / 2
      const textLeft = left + ICON_SIZE + ICON_GAP

      stats.forEach(({ item }, i) => {
        const rowCenterY = blockTop + (i * rowHeight) + (rowHeight / 2)
        const stackTop = rowCenterY - (STACK_HEIGHT / 2)
        const baseline = stackTop + VALUE_CAP_HEIGHT
        drawStatIcon(ctx, icons[i], left, rowCenterY - (ICON_SIZE / 2), ICON_SIZE, options.trackColor, ICON_STROKE_SCALE)

        ctx.save()
        ctx.fillStyle = options.textColor
        ctx.font = `700 ${VALUE_SIZE}px ${options.fonts.numeric}`
        ctx.fillText(item.value, textLeft, baseline)
        if (rows[i].unitText) {
          ctx.font = `700 ${UNIT_SIZE}px ${options.fonts.numeric}`
          ctx.fillText(rows[i].unitText, textLeft + rows[i].valueWidth, baseline)
        }
        ctx.globalAlpha *= LABEL_ALPHA
        ctx.font = `500 ${LABEL_SIZE}px ${options.fonts.text}`
        ctx.fillText(item.label.toUpperCase(), textLeft, baseline + LABEL_OFFSET)
        ctx.restore()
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
  createRenderer: (data, options) => createRouteAnimationRenderer(data, options, { createStatsBlock }),
}
