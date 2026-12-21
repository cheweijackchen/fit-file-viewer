import type { OverlayPlan, ScrimPlan, StatPlan, TitlePlan } from './flyoverStatsLayout'
import { overlayShadeColor, overlayTextColor, setFont } from './flyoverStatsText'
import { truncateText } from '../../shareImage/format'
import type { StatLayer } from '../liveStats'
import { fillFixedTextRight } from '../templates/fixedWidthText'
import type { ShareVideoOptions, VideoContext2D } from '../types'

const SHADOW_ALPHA = 0.7
const SHADOW_BLUR = 14
const SHADOW_OFFSET_Y = 2
const LABEL_ALPHA = 0.85

function drawScrim(ctx: VideoContext2D, scrim: ScrimPlan, options: ShareVideoOptions, width: number) {
  const strong = overlayShadeColor(options, scrim.alpha)
  const clear = overlayShadeColor(options, 0)
  if (scrim.kind === 'linear') {
    const gradient = ctx.createLinearGradient(0, scrim.top, 0, scrim.bottom)
    gradient.addColorStop(0, scrim.strongEnd === 'top' ? strong : clear)
    gradient.addColorStop(1, scrim.strongEnd === 'top' ? clear : strong)
    ctx.fillStyle = gradient
    ctx.fillRect(0, scrim.top, width, scrim.bottom - scrim.top)
    return
  }
  const gradient = ctx.createRadialGradient(scrim.cx, scrim.cy, 0, scrim.cx, scrim.cy, scrim.radius)
  gradient.addColorStop(0, strong)
  gradient.addColorStop(1, clear)
  ctx.fillStyle = gradient
  ctx.fillRect(scrim.cx - scrim.radius, scrim.cy - scrim.radius, scrim.radius * 2, scrim.radius * 2)
}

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
  // Shadow blur ignores the transform, so it follows the canvas / video size ratio (preview canvases are smaller).
  const canvasWidth = ctx.canvas?.width
  const scale = typeof canvasWidth === 'number' && canvasWidth > 0 ? canvasWidth / size.width : 1
  ctx.save()
  ctx.textBaseline = 'alphabetic'
  plan.scrims.forEach(scrim => drawScrim(ctx, scrim, options, size.width))
  ctx.fillStyle = overlayTextColor(options)
  ctx.shadowColor = overlayShadeColor(options, SHADOW_ALPHA)
  ctx.shadowBlur = SHADOW_BLUR * scale
  ctx.shadowOffsetY = SHADOW_OFFSET_Y * scale
  if (plan.title) {
    drawTitle(ctx, plan.title, options)
  }
  plan.stats.forEach((stat, i) => drawStat(ctx, stat, layers[i] ?? [], options))
  ctx.restore()
}
