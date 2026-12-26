import { applyTextShadow } from './flyoverOverlayKit'
import { overlayShadeColor, overlayTextColor, setFont } from './flyoverStatsText'
import type { HudLayout, Rect } from './hudLayout'
import { splitCells } from './hudLayout'
import { altitudeTicks, compassTicks, formatBearing, type HudVisibility } from './hudMath'
import type { HudReadings } from './hudState'
import { formatShareDistanceKm, truncateText } from '../../shareImage/format'
import { fillFixedTextRight, measureFixedText } from '../templates/fixedWidthText'
import type { ShareVideoOptions, VideoContext2D } from '../types'

const PANEL_ALPHA = 0.45
const READOUT_ALPHA = 0.85
const CELL_ALPHA = 0.78
const FRAME_LINE_ALPHA = 0.35
const DIM_TEXT_ALPHA = 0.95
/** Smallest text (design units, 405 wide = about 29 px at 1080): labels, units and tape numbers. */
const AUX_FONT = 11
const EDGE_FADE_UNITS = 30
/** Tape ticks closer than this (design units) to the readout box are left out, so they do not show through it. */
const TAPE_READOUT_CLEARANCE = 6

interface HudDrawParams {
  ctx: VideoContext2D;
  layout: HudLayout;
  readings: HudReadings;
  bearingDeg: number;
  /** Visibility of the moving point; the frame around it follows. */
  markerAlpha: number;
  visibility: HudVisibility;
  options: ShareVideoOptions;
  frameWidth: number;
}

function edgeFade(distanceFromCenter: number, halfExtent: number, fadeLength: number): number {
  return Math.max(0, Math.min(1, (halfExtent - Math.abs(distanceFromCenter)) / fadeLength))
}

function strokeLine(ctx: VideoContext2D, x1: number, y1: number, x2: number, y2: number) {
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
}

function fillPanel(ctx: VideoContext2D, rect: Rect, color: string) {
  ctx.fillStyle = color
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height)
}

function strokePanel(ctx: VideoContext2D, rect: Rect, lineWidth: number) {
  ctx.lineWidth = lineWidth
  ctx.strokeRect(rect.x, rect.y, rect.width, rect.height)
}

function drawCompass({ ctx, layout, bearingDeg, options, frameWidth }: HudDrawParams, alpha: number) {
  const { compass, unit } = layout
  const accent = options.trackColor
  const white = overlayTextColor(options)
  ctx.save()
  ctx.globalAlpha = alpha
  fillPanel(ctx, compass.readout, overlayShadeColor(options, READOUT_ALPHA))
  ctx.save()
  applyTextShadow(ctx, options, frameWidth)
  ctx.strokeStyle = white
  ctx.fillStyle = white
  ctx.lineWidth = 1.2 * unit
  ctx.save()
  ctx.beginPath()
  ctx.rect(compass.centerX - compass.halfWidth - unit, 0, (compass.halfWidth * 2) + (2 * unit), compass.lineY + unit)
  ctx.clip()
  ctx.save()
  ctx.globalAlpha *= 0.5
  strokeLine(ctx, compass.centerX - compass.halfWidth, compass.lineY, compass.centerX + compass.halfWidth, compass.lineY)
  ctx.restore()
  ctx.textAlign = 'center'
  setFont(ctx, 500, 11 * unit, options.fonts.numeric)
  for (const tick of compassTicks(bearingDeg, compass.halfSpanDeg, 15)) {
    const x = compass.centerX + (tick.offsetDeg * compass.pxPerDeg)
    ctx.save()
    ctx.globalAlpha *= edgeFade(x - compass.centerX, compass.halfWidth, EDGE_FADE_UNITS * unit)
    strokeLine(ctx, x, compass.lineY, x, compass.lineY - (tick.major ? compass.majorTick : compass.minorTick))
    if (tick.label) {
      ctx.fillText(tick.label, x, compass.labelBaseline)
    }
    ctx.restore()
  }
  ctx.restore()
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.moveTo(compass.centerX, compass.pointer.apexY)
  ctx.lineTo(compass.centerX - compass.pointer.halfWidth, compass.pointer.baseY)
  ctx.lineTo(compass.centerX + compass.pointer.halfWidth, compass.pointer.baseY)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = accent
  strokePanel(ctx, compass.readout, unit)
  ctx.fillStyle = accent
  ctx.textAlign = 'center'
  setFont(ctx, 700, 12 * unit, options.fonts.numeric)
  ctx.fillText(formatBearing(bearingDeg), compass.centerX, compass.readout.y + (compass.readout.height * 0.7))
  ctx.restore()
}

function drawAltitudeTape({ ctx, layout, readings, options, frameWidth }: HudDrawParams, alpha: number) {
  if (readings.altitudeM === null) {
    return
  }
  const { tape, readout, pxPerMeter, stepM, labelEvery } = layout.altitude
  const { unit } = layout
  const white = overlayTextColor(options)
  const accent = options.trackColor
  const centerY = tape.y + (tape.height / 2)
  const right = tape.x + tape.width
  ctx.save()
  ctx.globalAlpha = alpha
  fillPanel(ctx, tape, overlayShadeColor(options, PANEL_ALPHA))
  ctx.save()
  applyTextShadow(ctx, options, frameWidth)
  ctx.strokeStyle = white
  ctx.fillStyle = white
  ctx.save()
  ctx.globalAlpha *= FRAME_LINE_ALPHA
  strokePanel(ctx, tape, unit)
  ctx.restore()
  ctx.save()
  ctx.beginPath()
  ctx.rect(tape.x, tape.y, tape.width, tape.height)
  ctx.clip()
  ctx.lineWidth = 1.2 * unit
  ctx.textAlign = 'left'
  setFont(ctx, 500, AUX_FONT * unit, options.fonts.numeric)
  for (const tick of altitudeTicks(readings.altitudeM, (tape.height / 2) / pxPerMeter, stepM, labelEvery)) {
    const y = centerY - (tick.offsetM * pxPerMeter)
    if (Math.abs(y - centerY) < (readout.height / 2) + (TAPE_READOUT_CLEARANCE * unit)) {
      continue
    }
    ctx.save()
    ctx.globalAlpha *= edgeFade(y - centerY, tape.height / 2, EDGE_FADE_UNITS * unit)
    strokeLine(ctx, right - ((tick.labeled ? 16 : 10) * unit), y, right, y)
    if (tick.labeled) {
      ctx.globalAlpha *= 0.95
      fillFixedTextRight(ctx, String(tick.valueM), tape.x + (42 * unit), y + (3.5 * unit))
    }
    ctx.restore()
  }
  ctx.restore()
  ctx.textAlign = 'left'
  setFont(ctx, 500, AUX_FONT * unit, options.fonts.text)
  ctx.globalAlpha *= DIM_TEXT_ALPHA
  ctx.fillText('m', tape.x, layout.altitude.unitLabelBaseline)
  ctx.restore()
  const arrow = 10 * unit
  ctx.beginPath()
  ctx.moveTo(readout.x, readout.y)
  ctx.lineTo(right, readout.y)
  ctx.lineTo(right + arrow, readout.y + (readout.height / 2))
  ctx.lineTo(right, readout.y + readout.height)
  ctx.lineTo(readout.x, readout.y + readout.height)
  ctx.closePath()
  ctx.fillStyle = overlayShadeColor(options, READOUT_ALPHA)
  ctx.fill()
  ctx.strokeStyle = accent
  ctx.lineWidth = 1.5 * unit
  ctx.stroke()
  ctx.fillStyle = accent
  ctx.textAlign = 'left'
  setFont(ctx, 700, 15 * unit, options.fonts.numeric)
  fillFixedTextRight(ctx, String(Math.round(readings.altitudeM)), readout.x + (52 * unit), readout.y + (readout.height * 0.66))
  ctx.restore()
}

function drawDistanceBar({ ctx, layout, readings, options, frameWidth }: HudDrawParams, alpha: number) {
  if (readings.totalKm <= 0) {
    return
  }
  const { bar, unitLabelBaseline } = layout.distance
  const { unit } = layout
  const accent = options.trackColor
  const white = overlayTextColor(options)
  const share = Math.max(0, Math.min(1, readings.distanceKm / readings.totalKm))
  const fillHeight = bar.height * share
  const fillTop = bar.y + bar.height - fillHeight
  ctx.save()
  ctx.globalAlpha = alpha
  fillPanel(ctx, bar, overlayShadeColor(options, PANEL_ALPHA))
  fillPanel(ctx, {
    x: bar.x,
    y: fillTop,
    width: bar.width,
    height: fillHeight 
  }, accent)
  applyTextShadow(ctx, options, frameWidth)
  ctx.strokeStyle = white
  ctx.save()
  ctx.globalAlpha *= FRAME_LINE_ALPHA
  strokePanel(ctx, bar, unit)
  ctx.restore()
  ctx.fillStyle = white
  ctx.textAlign = 'right'
  setFont(ctx, 500, AUX_FONT * unit, options.fonts.text)
  ctx.save()
  ctx.globalAlpha *= DIM_TEXT_ALPHA
  ctx.fillText(
    truncateText(options.labels.distance, 70 * unit, value => ctx.measureText(value).width),
    bar.x + bar.width,
    unitLabelBaseline,
  )
  ctx.restore()
  const textRight = bar.x - (6 * unit)
  const walkedBaseline = Math.max(bar.y + (12 * unit), Math.min(fillTop + (8 * unit), bar.y + bar.height - (16 * unit)))
  ctx.textAlign = 'left'
  ctx.fillStyle = accent
  setFont(ctx, 700, 12 * unit, options.fonts.numeric)
  fillFixedTextRight(ctx, formatShareDistanceKm(readings.distanceKm), textRight, walkedBaseline)
  ctx.fillStyle = white
  ctx.textAlign = 'right'
  setFont(ctx, 500, AUX_FONT * unit, options.fonts.numeric)
  ctx.save()
  ctx.globalAlpha *= DIM_TEXT_ALPHA
  ctx.fillText(`/${formatShareDistanceKm(readings.totalKm)} km`, textRight, walkedBaseline + (14 * unit))
  ctx.restore()
  ctx.restore()
}

function drawMarkerFrame({ ctx, layout, readings, options, frameWidth }: HudDrawParams, alpha: number) {
  const { centerX, centerY, half, arm } = layout.marker
  const { unit } = layout
  ctx.save()
  ctx.globalAlpha = alpha
  applyTextShadow(ctx, options, frameWidth)
  ctx.strokeStyle = options.trackColor
  ctx.lineWidth = 2 * unit
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const cornerX = centerX + (sx * half)
    const cornerY = centerY + (sy * half)
    ctx.beginPath()
    ctx.moveTo(cornerX, cornerY - (sy * arm))
    ctx.lineTo(cornerX, cornerY)
    ctx.lineTo(cornerX - (sx * arm), cornerY)
    ctx.stroke()
  }
  if (readings.ascentM !== null) {
    ctx.fillStyle = overlayTextColor(options)
    ctx.textAlign = 'left'
    const textX = centerX + half + (8 * unit)
    setFont(ctx, 700, 12 * unit, options.fonts.numeric)
    ctx.fillText(`+${Math.round(readings.ascentM)} m`, textX, centerY - (4 * unit))
    ctx.save()
    ctx.globalAlpha *= DIM_TEXT_ALPHA
    setFont(ctx, 500, AUX_FONT * unit, options.fonts.text)
    ctx.fillText(options.labels.ascent, textX, centerY + (10 * unit))
    ctx.restore()
  }
  ctx.restore()
}

function drawReadouts({ ctx, layout, readings, options, frameWidth }: HudDrawParams, alpha: number) {
  const { unit } = layout
  const cells = splitCells(layout.readouts, readings.cells.length, unit)
  if (cells.length === 0) {
    return
  }
  const accent = options.trackColor
  const white = overlayTextColor(options)
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.save()
  ctx.globalAlpha *= FRAME_LINE_ALPHA
  fillPanel(ctx, {
    ...layout.readouts,
    x: layout.readouts.x - unit,
    y: layout.readouts.y - unit,
    width: layout.readouts.width + (2 * unit),
    height: layout.readouts.height + (2 * unit),
  }, white)
  ctx.restore()
  cells.forEach(cell => fillPanel(ctx, cell, overlayShadeColor(options, CELL_ALPHA)))
  ctx.save()
  applyTextShadow(ctx, options, frameWidth)
  ctx.textAlign = 'left'
  readings.cells.forEach((layers, i) => {
    const rect = cells[i]
    const left = rect.x + (10 * unit)
    for (const { item, alpha: layerAlpha } of layers) {
      ctx.save()
      ctx.globalAlpha *= layerAlpha
      ctx.fillStyle = accent
      setFont(ctx, 500, AUX_FONT * unit, options.fonts.text)
      ctx.fillText(truncateText(item.label, rect.width - (20 * unit), value => ctx.measureText(value).width), left, rect.y + (18 * unit))
      ctx.fillStyle = white
      setFont(ctx, 700, 15 * unit, options.fonts.numeric)
      const baseline = rect.y + (40 * unit)
      const valueWidth = measureFixedText(ctx, item.value)
      if (/\d/.test(item.value)) {
        fillFixedTextRight(ctx, item.value, left + valueWidth, baseline)
      } else {
        ctx.fillText(item.value, left, baseline)
      }
      if (item.unit) {
        setFont(ctx, 500, AUX_FONT * unit, options.fonts.numeric)
        ctx.save()
        ctx.globalAlpha *= DIM_TEXT_ALPHA
        ctx.fillText(` ${item.unit}`, left + valueWidth, baseline)
        ctx.restore()
      }
      ctx.restore()
    }
  })
  ctx.restore()
  ctx.restore()
}

/** Draws every HUD element for one frame; `visibility` scales the groups' opacity (0 skips a group). */
export function drawHud(params: HudDrawParams) {
  const { ctx, visibility } = params
  ctx.save()
  ctx.textBaseline = 'alphabetic'
  if (visibility.base > 0) {
    drawAltitudeTape(params, visibility.base)
    drawDistanceBar(params, visibility.base)
    drawReadouts(params, visibility.base)
  }
  if (visibility.follow > 0) {
    drawCompass(params, visibility.follow)
  }
  const frameAlpha = visibility.frame * Math.min(1, Math.max(0, params.markerAlpha))
  if (frameAlpha > 0) {
    drawMarkerFrame(params, frameAlpha)
  }
  ctx.restore()
}
