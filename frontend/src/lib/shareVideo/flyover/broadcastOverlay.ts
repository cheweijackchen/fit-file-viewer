import { type Box, decimateIndices, fitMinimap, pickInkColor, type Point, shrinkToFit, slantedPlate, walkedUpTo } from './broadcastGeometry'
import { FLYOVER_BROADCAST_MAX_STATS } from './constants'
import type { FlyoverOverlay, FlyoverOverlayFactory } from './flyoverOverlay'
import { canvasScale, createOverlaySampler, projectTrack, roundedRectPath } from './flyoverOverlayKit'
import { overlayShadeColor, overlayTextColor, setFont } from './flyoverStatsText'
import { withAlpha } from '../../shareImage/color'
import { formatShareDuration, truncateText } from '../../shareImage/format'
import { createLiveStats, type StatLayer } from '../liveStats'
import { fillFixedTextRight, measureFixedText } from '../templates/fixedWidthText'
import { resolveKeyedStats } from '../templates/routeAnimation'
import { easeOutCubic, phaseProgress } from '../timeline'
import type { VideoContext2D } from '../types'
import { frameUnit } from '../videoSize'

/** The layout is drawn in a 405 x 720 design space and scaled to the frame. */
const DESIGN_WIDTH = 405
const MARGIN = 16
const TOP = 20
export const BROADCAST_BOTTOM = 36
const MINIMAP_SIZE = 112
/** A square frame has less height to spare for the map in its corner. */
const SQUARE_MINIMAP_SIZE = 100
const MINIMAP_PADDING = 14
const MINIMAP_POINTS = 400
const PLATE_PAD_LEFT = 18
const PLATE_PAD_RIGHT = 34
const PLATE_SLANT = 18
const BAR_SLANT = 14
const BAR_WIDTH = 373
const BAR_PAD_LEFT = 18
const BAR_PAD_RIGHT = 28
const STAT_GAP = 14
const LABEL_GAP = 3
/** Units are half the value size, but never smaller than this (design units) so they stay legible once scaled to the frame. */
const UNIT_MIN_FONT = 11

function unitFontSize(valueFont: number): number {
  return Math.max(UNIT_MIN_FONT, Math.round(valueFont / 2))
}
const SLIDE_MS = 700
const SHADOW_ALPHA = 0.4
const SHADOW_BLUR = 6
const SHADOW_OFFSET_Y = 2
const PLATE_ALPHA = 0.9
const MINIMAP_ALPHA = 0.78
const LABEL_ALPHA = 0.92
const BAR_FONT = 13
const BAR_MIN_FONT = 11
const TITLE_FONT = 24
const TITLE_MIN_FONT = 17

interface Plan {
  scale: number;
  timer: { badge: Box; clock: Box; clockWidth: number; };
  minimap: Box;
  plate: { title: string; font: number; box: Box; } | null;
  bar: { box: Box; font: number; stats: StatPlan[]; } | null;
}

interface StatPlan {
  /** Left edge of the stat's label, relative to the bar's left padding edge. */
  x: number;
  labelWidth: number;
  slot: number;
  unit: number;
}

function fillPolygon(ctx: VideoContext2D, points: Point[]) {
  ctx.beginPath()
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
  ctx.closePath()
  ctx.fill()
}

/** Play triangle that stands in for the "replay" tag text (no new copy needed). */
function drawPlayIcon(ctx: VideoContext2D, box: Box, color: string) {
  const size = box.height * 0.42
  const cx = box.x + (box.width / 2)
  const cy = box.y + (box.height / 2)
  ctx.fillStyle = color
  fillPolygon(ctx, [
    {
      x: cx - (size * 0.4),
      y: cy - (size / 2) 
    },
    {
      x: cx + (size * 0.6),
      y: cy 
    },
    {
      x: cx - (size * 0.4),
      y: cy + (size / 2) 
    },
  ])
}

/**
 * Sports-broadcast cards over the flyover: elapsed-time tag, a 2D minimap with the live position, and a slanted
 * name plate with a stats bar that carries the route progress line. Only existing labels, numbers and the title are drawn.
 */
export function createFlyoverBroadcastOverlay(): FlyoverOverlayFactory {
  return ({ data, options, size, durationMs }): FlyoverOverlay => {
    const sampler = createOverlaySampler(data, durationMs, options)
    const points = projectTrack(data)
    const keyed = resolveKeyedStats(data, options).slice(0, FLYOVER_BROADCAST_MAX_STATS)
    const liveStats = createLiveStats(keyed, options.labels, sampler.series)
    const scale = frameUnit(size, DESIGN_WIDTH)
    const designWidth = size.width / scale
    const designHeight = size.height / scale
    const minimapSize = size.width === size.height ? SQUARE_MINIMAP_SIZE : MINIMAP_SIZE
    const minimapBox: Box = {
      x: designWidth - MARGIN - minimapSize,
      y: TOP,
      width: minimapSize,
      height: minimapSize 
    }
    const fit = fitMinimap(points, minimapBox, MINIMAP_PADDING)
    // The thinned-out line keeps the original index of every point, so the walked part can be cut where the dot is.
    const keptIndices = decimateIndices(points.length, MINIMAP_POINTS)
    const mapPoints = keptIndices.map(i => fit.project(points[i]))
    const shadowColor = overlayShadeColor(options, SHADOW_ALPHA)
    const textColor = overlayTextColor(options)
    // Fixed for the factory's life: the dark background color and the overlay text color are what the plate ink can be.
    const ink = pickInkColor(options.trackColor, [options.backgroundColors.dark, textColor])
    const clockReserve = formatShareDuration(data.stats.durationSec)
    let plan: Plan | null = null

    function planLayout(ctx: VideoContext2D): Plan {
      setFont(ctx, 700, 13, options.fonts.numeric)
      const clockWidth = measureFixedText(ctx, clockReserve)
      const tagHeight = 27
      const badge: Box = {
        x: MARGIN,
        y: TOP,
        width: 30,
        height: tagHeight 
      }
      const clock: Box = {
        x: badge.x + badge.width,
        y: TOP,
        width: clockWidth + 20,
        height: tagHeight 
      }
      const barFont = fitBarFont(ctx)
      const stats = planStats(ctx, barFont)
      const barHeight = keyed.length > 0 ? 3 + 9 + barFont + 10 + 2 : 0
      const barBox: Box = {
        x: 0,
        y: designHeight - BROADCAST_BOTTOM - barHeight,
        width: BAR_WIDTH,
        height: barHeight 
      }
      const bar = keyed.length > 0 ? {
        box: barBox,
        font: barFont,
        stats 
      } : null
      let platePlan: Plan['plate'] = null
      if (options.title) {
        const maxText = BAR_WIDTH - PLATE_PAD_LEFT - PLATE_PAD_RIGHT
        const measure = (font: number) => (text: string) => {
          setFont(ctx, 900, font, options.fonts.text)
          return ctx.measureText(text).width
        }
        const font = shrinkToFit(TITLE_FONT, TITLE_MIN_FONT, maxText, s => measure(s)(options.title ?? ''))
        const title = truncateText(options.title, maxText, measure(font))
        const textWidth = measure(font)(title)
        const height = (font * 1.15) + 16
        platePlan = {
          title,
          font,
          box: {
            x: 0,
            y: barBox.y - height,
            width: textWidth + PLATE_PAD_LEFT + PLATE_PAD_RIGHT,
            height 
          } 
        }
        if (!bar) {
          platePlan.box.y = designHeight - BROADCAST_BOTTOM - height
        }
      }
      return {
        scale,
        timer: {
          badge,
          clock,
          clockWidth 
        },
        minimap: minimapBox,
        plate: platePlan,
        bar,
      }
    }

    function statWidths(ctx: VideoContext2D, font: number): StatPlan[] {
      let x = 0
      return keyed.map((stat, i) => {
        const reserve = liveStats.reservations[i]
        setFont(ctx, 500, font, options.fonts.text)
        const labelWidth = ctx.measureText(`${stat.item.label} `).width + LABEL_GAP
        setFont(ctx, 700, font, options.fonts.numeric)
        const slot = measureFixedText(ctx, reserve.value)
        setFont(ctx, 700, unitFontSize(font), options.fonts.numeric)
        const unit = reserve.unit ? ctx.measureText(` ${reserve.unit}`).width : 0
        const planned = {
          x,
          labelWidth,
          slot,
          unit 
        }
        x += labelWidth + slot + unit + STAT_GAP
        return planned
      })
    }

    function fitBarFont(ctx: VideoContext2D): number {
      const maxWidth = BAR_WIDTH - BAR_PAD_LEFT - BAR_PAD_RIGHT
      return shrinkToFit(BAR_FONT, BAR_MIN_FONT, maxWidth, (font) => {
        const stats = statWidths(ctx, font)
        const last = stats[stats.length - 1]
        return last ? last.x + last.labelWidth + last.slot + last.unit : 0
      })
    }

    function planStats(ctx: VideoContext2D, font: number): StatPlan[] {
      return statWidths(ctx, font)
    }

    function drawStat(ctx: VideoContext2D, stat: StatPlan, layers: StatLayer[], left: number, baseline: number, font: number) {
      const text = overlayTextColor(options)
      for (const layer of layers) {
        ctx.globalAlpha = layer.alpha
        ctx.textAlign = 'left'
        ctx.fillStyle = withAlpha(text, LABEL_ALPHA)
        setFont(ctx, 500, font, options.fonts.text)
        ctx.fillText(`${layer.item.label} `, left + stat.x, baseline)
        ctx.fillStyle = text
        setFont(ctx, 700, font, options.fonts.numeric)
        const right = left + stat.x + stat.labelWidth + stat.slot
        if (layer.fixedDigits) {
          fillFixedTextRight(ctx, layer.item.value, right, baseline)
        } else {
          ctx.fillText(layer.item.value, right - ctx.measureText(layer.item.value).width, baseline)
        }
        if (layer.item.unit) {
          setFont(ctx, 700, unitFontSize(font), options.fonts.numeric)
          ctx.fillText(` ${layer.item.unit}`, right, baseline)
        }
      }
      ctx.globalAlpha = 1
    }

    function drawMap(ctx: VideoContext2D, box: Box, segmentIndex: number, head: { x: number; y: number; }) {
      ctx.save()
      roundedRectPath(ctx, box, 8)
      ctx.clip()
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      const trace = (line: Point[]) => {
        ctx.beginPath()
        line.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)))
      }
      ctx.lineWidth = 2
      ctx.strokeStyle = withAlpha(overlayTextColor(options), 0.5)
      trace(mapPoints)
      ctx.stroke()
      const here = fit.project(head)
      const walked = walkedUpTo(mapPoints, keptIndices, segmentIndex, here)
      ctx.lineWidth = 3
      ctx.strokeStyle = options.trackColor
      trace(walked)
      ctx.stroke()
      if (mapPoints.length > 0) {
        ctx.fillStyle = overlayTextColor(options)
        ctx.beginPath()
        ctx.arc(mapPoints[0].x, mapPoints[0].y, 3.2, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = overlayTextColor(options)
        ctx.strokeStyle = options.trackColor
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.arc(here.x, here.y, 5.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      }
      ctx.restore()
    }

    return {
      occupied(ctx) {
        plan ??= planLayout(ctx)
        const { timer, minimap, plate, bar } = plan
        const timerBox = {
          x: timer.badge.x,
          y: timer.badge.y,
          width: timer.clock.x + timer.clock.width - timer.badge.x,
          height: timer.badge.height,
        }
        const boxes = [...(data.stats.durationSec > 0 ? [timerBox] : []), minimap, ...(plate ? [plate.box] : []), ...(bar ? [bar.box] : [])]
        return boxes.map(box => ({
          left: box.x * scale,
          top: box.y * scale,
          right: (box.x + box.width) * scale,
          bottom: (box.y + box.height) * scale,
        }))
      },
      draw(ctx, tMs, { progress }) {
        plan ??= planLayout(ctx)
        const p = plan
        const dark = overlayShadeColor(options, PLATE_ALPHA)
        const text = textColor
        const slide = 1 - easeOutCubic(phaseProgress(tMs, 0, SLIDE_MS))
        const sample = sampler.sampleAt(progress, tMs)
        const elapsed = sample ? sample.elapsedSec : data.stats.durationSec * progress

        ctx.save()
        ctx.scale(p.scale, p.scale)
        ctx.textBaseline = 'alphabetic'
        // Shadow blur ignores the transform: scale it by canvas / video width like the kit's text shadow (preview canvases are smaller).
        const shadowScale = p.scale * canvasScale(ctx, size.width)
        ctx.shadowColor = shadowColor
        ctx.shadowBlur = SHADOW_BLUR * shadowScale
        ctx.shadowOffsetY = SHADOW_OFFSET_Y * shadowScale

        // Time tag, sliding in from the left; left out when the activity has no time.
        if (data.stats.durationSec > 0) {
          ctx.save()
          ctx.translate(-slide * 160, 0)
          const { badge, clock } = p.timer
          ctx.fillStyle = options.trackColor
          ctx.fillRect(badge.x, badge.y, badge.width, badge.height)
          ctx.shadowColor = 'transparent'
          drawPlayIcon(ctx, badge, ink)
          ctx.shadowColor = shadowColor
          ctx.fillStyle = overlayShadeColor(options, 0.85)
          ctx.fillRect(clock.x, clock.y, clock.width, clock.height)
          ctx.shadowColor = 'transparent'
          ctx.fillStyle = text
          ctx.textAlign = 'left'
          setFont(ctx, 700, 13, options.fonts.numeric)
          fillFixedTextRight(ctx, formatShareDuration(elapsed), clock.x + 10 + p.timer.clockWidth, clock.y + 18)
          ctx.restore()
        }

        // Minimap, sliding in from the right.
        ctx.save()
        ctx.translate(slide * 160, 0)
        const map = p.minimap
        ctx.fillStyle = overlayShadeColor(options, MINIMAP_ALPHA)
        roundedRectPath(ctx, map, 8)
        ctx.fill()
        ctx.shadowColor = 'transparent'
        ctx.strokeStyle = withAlpha(text, 0.25)
        ctx.lineWidth = 1
        ctx.stroke()
        drawMap(ctx, p.minimap, sampler.segmentAt(progress).index, sampler.path.pointAt(progress))
        ctx.fillStyle = withAlpha(text, 0.85)
        ctx.textAlign = 'left'
        setFont(ctx, 500, 11, options.fonts.numeric)
        ctx.fillText(`${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%`, map.x + 8, map.y + map.height - 6)
        ctx.restore()

        // Name plate and stats bar, sliding in from the left.
        ctx.save()
        ctx.translate(-slide * (BAR_WIDTH + 40), 0)
        ctx.shadowColor = shadowColor
        if (p.plate) {
          ctx.fillStyle = options.trackColor
          fillPolygon(ctx, slantedPlate(p.plate.box, PLATE_SLANT))
          ctx.shadowColor = 'transparent'
          ctx.fillStyle = ink
          ctx.textAlign = 'left'
          setFont(ctx, 900, p.plate.font, options.fonts.text)
          ctx.fillText(p.plate.title, PLATE_PAD_LEFT, p.plate.box.y + p.plate.box.height - 10)
        }
        if (p.bar) {
          ctx.shadowColor = shadowColor
          ctx.fillStyle = dark
          fillPolygon(ctx, slantedPlate(p.bar.box, BAR_SLANT))
          ctx.shadowColor = 'transparent'
          ctx.save()
          ctx.beginPath()
          ctx.moveTo(p.bar.box.x, p.bar.box.y)
          ctx.lineTo(p.bar.box.x + p.bar.box.width, p.bar.box.y)
          ctx.lineTo(p.bar.box.x + p.bar.box.width - BAR_SLANT, p.bar.box.y + p.bar.box.height)
          ctx.lineTo(p.bar.box.x, p.bar.box.y + p.bar.box.height)
          ctx.closePath()
          ctx.clip()
          ctx.fillStyle = options.trackColor
          ctx.fillRect(p.bar.box.x, p.bar.box.y, p.bar.box.width * Math.min(1, Math.max(0, progress)), 3)
          ctx.restore()
          const layers = liveStats.frameAt({
            started: tMs >= sampler.segments.introEnd,
            finished: tMs >= sampler.closing.startMs,
            segment: sampler.segmentAt(progress, tMs),
            swap: phaseProgress(tMs, sampler.closing.startMs, sampler.closing.endMs),
          })
          const baseline = p.bar.box.y + 3 + 9 + p.bar.font
          p.bar.stats.forEach((stat, i) => drawStat(ctx, stat, layers[i], BAR_PAD_LEFT, baseline, p.bar?.font ?? BAR_FONT))
        }
        ctx.restore()
        ctx.restore()
      },
    }
  }
}
