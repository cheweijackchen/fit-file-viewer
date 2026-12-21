import { applyTextShadow, drawScrim } from './flyoverOverlayKit'
import type { OverlayPlan, StatPlan, TitlePlan } from './flyoverStatsLayout'
import { overlayTextColor, setFont } from './flyoverStatsText'
import { truncateText } from '../../shareImage/format'
import type { StatLayer } from '../liveStats'
import { fillFixedTextRight } from '../templates/fixedWidthText'
import type { ShareVideoOptions, VideoContext2D } from '../types'

const LABEL_ALPHA = 0.85

function drawTitle(ctx: VideoContext2D, title: TitlePlan, options: ShareVideoOptions) {
  ctx.save()
  setFont(ctx, 700, title.size, options.fonts.text)
  ctx.textAlign = title.align
  ctx.fillText(title.text, title.x, title.baseline)
  ctx.restore()
}

function drawStat(ctx: VideoContext2D, plan: StatPlan, layers: StatLayer[], options: ShareVideoOptions) {
  const textWidth = plan.slotWidth + plan.unitWidth
  const startX = plan.align === 'center' ? plan.x - (textWidth / 2) : (plan.align === 'right' ? plan.x - textWidth : plan.x)
  for (const { item, alpha, fixedDigits } of layers) {
    ctx.save()
    ctx.globalAlpha *= alpha
    ctx.textAlign = 'left'
    setFont(ctx, 700, plan.valueSize, options.fonts.numeric)
    if (fixedDigits) {
      fillFixedTextRight(ctx, item.value, startX + plan.slotWidth, plan.valueBaseline)
    } else {
      ctx.fillText(item.value, startX + (plan.slotWidth - ctx.measureText(item.value).width), plan.valueBaseline)
    }
    if (item.unit) {
      setFont(ctx, 700, plan.unitSize, options.fonts.numeric)
      ctx.fillText(` ${item.unit}`, startX + plan.slotWidth, plan.valueBaseline)
    }
    ctx.globalAlpha *= LABEL_ALPHA
    ctx.textAlign = plan.align
    setFont(ctx, 500, plan.labelSize, options.fonts.text)
    ctx.fillText(
      truncateText(item.label, plan.labelMaxWidth, value => ctx.measureText(value).width),
      plan.x,
      plan.labelBaseline,
    )
    ctx.restore()
  }
}

/** Draws the scrims, then the title and the stats (white, with a drop shadow) of an overlay plan. */
export function drawOverlay(
  ctx: VideoContext2D,
  plan: OverlayPlan,
  layers: StatLayer[][],
  options: ShareVideoOptions,
  size: { width: number; height: number; },
) {
  ctx.save()
  ctx.textBaseline = 'alphabetic'
  plan.scrims.forEach(scrim => drawScrim(ctx, scrim, options, size.width))
  ctx.fillStyle = overlayTextColor(options)
  applyTextShadow(ctx, options, size.width)
  if (plan.title) {
    drawTitle(ctx, plan.title, options)
  }
  plan.stats.forEach((stat, i) => drawStat(ctx, stat, layers[i] ?? [], options))
  ctx.restore()
}
