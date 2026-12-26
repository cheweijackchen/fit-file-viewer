import type { FlyoverOverlay, FlyoverOverlayFactory } from './flyoverOverlay'
import { applyTextShadow, createOverlaySampler, drawScrim } from './flyoverOverlayKit'
import { overlayShadeColor, overlayTextColor, setFont } from './flyoverStatsText'
import type { Rect } from './labelLayout'
import { createPulseBeatClock } from './pulseClock'
import { type PulseLayout, planPulseLayout } from './pulseLayout'
import { buildPulseReadout, hasHeartRate, type PulseReadout } from './pulseReadout'
import { BEAT_PEAK, traceAt } from './pulseWave'
import { PULSE_ZONE_COUNT, type PulseColors, resolvePulseColors, zoneCode } from './pulseZones'
import { withAlpha } from '../../shareImage/color'
import { formatShareDistanceKm, formatShareDuration, truncateText } from '../../shareImage/format'
import type { ShareRenderData } from '../../shareImage/types'
import type { ShareVideoOptions, VideoContext2D } from '../types'

const HEART_PATH = 'M19.5 12.6 12 20l-7.5-7.4A5 5 0 1 1 12 6a5 5 0 1 1 7.5 6.6Z'
const HEART_VIEWBOX = 24
const SCRIM_ALPHA = 0.85
const MUTED_ALPHA = 0.9
const CAPTION_ALPHA = 0.95
const INACTIVE_ZONE_ALPHA = 0.5
const TRACE_FADE_STOP = 0.7
const TRACE_FADE_ALPHA = 0.7

function drawHeader(ctx: VideoContext2D, layout: PulseLayout, options: ShareVideoOptions, subtitle: string) {
  if (options.title) {
    setFont(ctx, 700, layout.title.size, options.fonts.text)
    ctx.fillText(truncateText(options.title, (layout.zones.cellWidth * 5) + (layout.zones.gap * 4), v => ctx.measureText(v).width), layout.title.x, layout.title.baseline)
  }
  if (!subtitle) {
    return
  }
  ctx.save()
  ctx.globalAlpha *= MUTED_ALPHA
  setFont(ctx, 500, layout.subtitle.size, options.fonts.numeric)
  ctx.fillText(subtitle, layout.subtitle.x, layout.subtitle.baseline)
  ctx.restore()
}

function drawHeart(ctx: VideoContext2D, layout: PulseLayout, color: string, path: Path2D) {
  const { x, y, size } = layout.heart
  ctx.save()
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = color
  ctx.translate(x, y)
  ctx.scale(size / HEART_VIEWBOX, size / HEART_VIEWBOX)
  ctx.fill(path)
  ctx.restore()
}

function roundedRect(ctx: VideoContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}

function drawReadout(ctx: VideoContext2D, layout: PulseLayout, options: ShareVideoOptions, colors: PulseColors, readout: PulseReadout, heartPath: Path2D) {
  const { value } = layout
  const hearty = readout.heartView
  const valueX = hearty ? value.x : value.plainX
  if (hearty) {
    drawHeart(ctx, layout, colors.heart, heartPath)
  }
  ctx.textAlign = 'left'
  setFont(ctx, 700, value.size, options.fonts.numeric)
  ctx.fillText(readout.value, valueX, value.baseline)
  const valueWidth = ctx.measureText(readout.value).width
  if (readout.unit) {
    ctx.save()
    ctx.globalAlpha *= MUTED_ALPHA
    setFont(ctx, 500, value.unitSize, options.fonts.text)
    ctx.fillText(readout.unit, valueX + valueWidth + value.unitGap, value.baseline)
    ctx.restore()
  }
  drawSide(ctx, layout, options, colors, readout)
}

function drawSide(ctx: VideoContext2D, layout: PulseLayout, options: ShareVideoOptions, colors: PulseColors, readout: PulseReadout) {
  const { pill, caption } = layout
  if (readout.zone !== null) {
    const code = zoneCode(readout.zone)
    setFont(ctx, 700, pill.size, options.fonts.numeric)
    const width = ctx.measureText(code).width + (2 * pill.padX)
    ctx.save()
    ctx.shadowColor = 'transparent'
    ctx.fillStyle = colors.zones[readout.zone]
    roundedRect(ctx, pill.right - width, pill.top, width, pill.height, pill.height / 2)
    ctx.fillStyle = overlayShadeColor(options, 1)
    ctx.textAlign = 'center'
    ctx.fillText(code, pill.right - (width / 2), pill.top + (pill.height * 0.72))
    ctx.restore()
  }
  ctx.save()
  ctx.textAlign = 'right'
  ctx.globalAlpha *= CAPTION_ALPHA
  setFont(ctx, 500, caption.size, options.fonts.numeric)
  const valueText = readout.caption.value
  const tail = valueText === null ? '' : ` ${valueText}`
  const tailWidth = ctx.measureText(tail).width
  const label = truncateText(readout.caption.label, Math.max(0, caption.maxWidth - tailWidth), v => ctx.measureText(v).width)
  ctx.fillText(`${label}${tail}`, caption.right, caption.baseline)
  ctx.restore()
}

function drawZones(ctx: VideoContext2D, layout: PulseLayout, colors: PulseColors, active: number | null) {
  const { zones } = layout
  ctx.save()
  ctx.shadowColor = 'transparent'
  for (let i = 0; i < PULSE_ZONE_COUNT; i++) {
    const isActive = i === active
    const height = isActive ? zones.activeHeight : zones.height
    ctx.globalAlpha = isActive ? 1 : INACTIVE_ZONE_ALPHA
    ctx.fillStyle = colors.zones[i]
    roundedRect(ctx, zones.x + (i * (zones.cellWidth + zones.gap)), zones.bottom - height, zones.cellWidth, height, zones.radius)
  }
  ctx.restore()
}

function drawTrace(ctx: VideoContext2D, layout: PulseLayout, options: ShareVideoOptions, colors: PulseColors, points: { x: number; y: number; }[], beatLift: number) {
  const { ecg } = layout
  const gradient = ctx.createLinearGradient(0, 0, ecg.endX, 0)
  gradient.addColorStop(0, withAlpha(overlayTextColor(options), 0))
  gradient.addColorStop(TRACE_FADE_STOP, withAlpha(overlayTextColor(options), TRACE_FADE_ALPHA))
  gradient.addColorStop(1, colors.pulseDot)
  ctx.save()
  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = gradient
  ctx.lineWidth = ecg.lineWidth
  ctx.lineJoin = 'round'
  ctx.beginPath()
  points.forEach(({ x, y }, i) => {
    const px = x * layout.scale
    const py = ecg.baselineY - (y * layout.scale * ecg.gain)
    if (i === 0) {
      ctx.moveTo(px, py)
    } else {
      ctx.lineTo(px, py)
    }
  })
  ctx.stroke()
  const endY = ecg.baselineY - ((points.at(-1)?.y ?? 0) * layout.scale * ecg.gain)
  ctx.fillStyle = colors.pulseDot
  ctx.globalAlpha = 0.3
  ctx.beginPath()
  ctx.arc(ecg.endX, endY, ecg.glowRadius * (1 + beatLift), 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 1
  ctx.beginPath()
  ctx.arc(ecg.endX, endY, ecg.dotRadius, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** Elapsed time and distance under the title; each is left out when the activity has none. */
function headerText(data: ShareRenderData, elapsedSec: number, distanceKm: number): string {
  return [
    data.stats.durationSec > 0 ? formatShareDuration(elapsedSec) : null,
    data.stats.distanceKm > 0 ? `${formatShareDistanceKm(distanceKm)} km` : null,
  ].filter(part => part !== null).join(' · ')
}

/**
 * Heart-rate overlay: a trace that scrolls at the pace of the live heart rate, the big reading with its zone pill and
 * a five-part zone bar. Activities without heart rate show the pace instead and no trace.
 */
export function createFlyoverPulseOverlay(): FlyoverOverlayFactory {
  return ({ data, options, size, durationMs }): FlyoverOverlay => {
    const sampler = createOverlaySampler(data, durationMs, options)
    const layout = planPulseLayout(size)
    const colors = resolvePulseColors()
    const heartView = hasHeartRate(data)
    // Without heart rate the reading is the pace, which without a distance may not exist at all.
    const hasReading = heartView || data.stats.distanceKm > 0 || data.stats.avgPaceSecPerKm !== null
    const { closing } = sampler
    // Built on the first draw (Path2D is a browser API), then reused by every frame.
    let heartPath: Path2D | null = null
    const clock = heartView ? createPulseBeatClock(data, sampler, durationMs) : null
    /** The title block at the top and the readings at the bottom. */
    function occupied(ctx: VideoContext2D): Rect[] {
      const { title, subtitle, value, zones, ecg, pill } = layout
      const zoneRight = zones.x + (zones.cellWidth * PULSE_ZONE_COUNT) + (zones.gap * (PULSE_ZONE_COUNT - 1))
      const time = headerText(data, data.stats.durationSec, data.stats.distanceKm)
      setFont(ctx, 500, subtitle.size, options.fonts.numeric)
      let width = ctx.measureText(time).width
      if (options.title) {
        setFont(ctx, 700, title.size, options.fonts.text)
        width = Math.max(width, ctx.measureText(truncateText(options.title, zoneRight - zones.x, v => ctx.measureText(v).width)).width)
      }
      const header = {
        left: title.x,
        top: options.title ? title.baseline - title.size : subtitle.baseline - subtitle.size,
        right: title.x + width,
        bottom: time ? subtitle.baseline : title.baseline,
      }
      const reading = {
        left: zones.x,
        top: Math.min(pill.top, value.baseline - value.size),
        right: Math.max(zoneRight, clock ? ecg.endX + ecg.dotRadius : 0),
        bottom: clock ? ecg.baselineY + ecg.trough + ecg.dotRadius : value.baseline,
      }
      return [...(options.title || time ? [header] : []), ...(hasReading ? [reading] : [])]
    }
    return {
      occupied,
      draw(ctx, tMs, { progress }) {
        const finished = tMs >= closing.startMs
        const sample = sampler.sampleAt(progress, tMs)
        const readout = buildPulseReadout(data, options.labels, sample, finished, heartView)
        const elapsed = sample?.elapsedSec ?? (progress * data.stats.durationSec)
        const distance = sample?.distanceKm ?? (progress * data.stats.distanceKm)
        ctx.save()
        ctx.textBaseline = 'alphabetic'
        if (hasReading) {
          drawScrim(ctx, {
            kind: 'linear',
            top: layout.scrimTop,
            bottom: size.height,
            strongEnd: 'bottom',
            alpha: SCRIM_ALPHA 
          }, options, size.width)
        }
        ctx.fillStyle = overlayTextColor(options)
        applyTextShadow(ctx, options, size.width)
        drawHeader(ctx, layout, options, headerText(data, elapsed, distance))
        if (hasReading) {
          heartPath ??= new Path2D(HEART_PATH)
          drawReadout(ctx, layout, options, colors, readout, heartPath)
        }
        if (heartView) {
          drawZones(ctx, layout, colors, readout.zone)
        }
        if (clock) {
          const points = traceAt(clock, tMs, layout.ecg.endX / layout.scale, layout.ecg.speed / layout.scale, layout.ecg.step / layout.scale)
          const lift = Math.max(0, points.at(-1)?.y ?? 0) / BEAT_PEAK
          drawTrace(ctx, layout, options, colors, points, lift)
        }
        ctx.restore()
      },
    }
  }
}
