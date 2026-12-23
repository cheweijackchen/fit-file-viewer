import { ASCENT_COUNT_OVERSHOOT, type AscentTransitionState, ascentTransitionState } from './elevationAscentTransition'
import {
  distanceToX,
  elevationRange,
  elevationToY,
  type ElevationRange,
  type ProfilePoint,
  type RibbonLayout,
  resampleProfile,
  profilePoints,
} from './elevationRibbonMath'
import type { RibbonReading } from './elevationRibbonState'
import { applyTextShadow, drawScrim, interpolateElevation, roundedRectPath } from './flyoverOverlayKit'
import { overlayShadeColor, overlayTextColor, setFont } from './flyoverStatsText'
import type { Rect } from './labelLayout'
import { formatShareDistanceKm, formatShareDuration, formatShareMeters, truncateText } from '../../shareImage/format'
import type { ElevationSample, ShareRenderData } from '../../shareImage/types'
import { fillFixedTextRight, measureFixedText } from '../templates/fixedWidthText'
import type { ShareVideoOptions, VideoContext2D } from '../types'

const CARD_ALPHA = 0.74
const TOP_SCRIM_ALPHA = 0.6
const FAINT_FILL_ALPHA = 0.08
const FAINT_LINE_ALPHA = 0.45
const DONE_FILL_ALPHA = 0.35
const AXIS_ALPHA = 0.9
/** Smallest text (design units, 405 wide = about 29 px at 1080): axis labels and the peak label. */
const AUX_FONT = 11
const SUBTITLE_ALPHA = 0.85
const SWEEP_ALPHA = 0.4
/** Half width of the sweep glow, design units; drawn as `SWEEP_SLICES` slices. */
const SWEEP_HALF_WIDTH = 26
const SWEEP_SLICES = 24

/** The closing swap from elevation to total ascent: the total in meters and how far along the swap is (0 = not started). */
export interface RibbonAscent {
  totalM: number;
  t: number;
}

function linePath(ctx: VideoContext2D, points: ProfilePoint[]) {
  ctx.beginPath()
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
}

function areaPath(ctx: VideoContext2D, points: ProfilePoint[], bottom: number) {
  linePath(ctx, points)
  ctx.lineTo(points[points.length - 1].x, bottom)
  ctx.lineTo(points[0].x, bottom)
  ctx.closePath()
}

/** Text of the header block, for fitting and for the area it covers. */
export function ribbonHeaderArea(ctx: VideoContext2D, layout: RibbonLayout, elapsedText: string, options: ShareVideoOptions): Rect {
  const u = layout.unit
  const { x, baseline, subBaseline } = layout.title
  setFont(ctx, 500, 12 * u, options.fonts.numeric)
  let textWidth = ctx.measureText(elapsedText).width
  if (options.title) {
    setFont(ctx, 700, 22 * u, options.fonts.text)
    const title = truncateText(options.title, layout.title.maxWidth, v => ctx.measureText(v).width)
    textWidth = Math.max(textWidth, ctx.measureText(title).width)
  }
  return {
    left: x,
    top: options.title ? baseline - (22 * u) : subBaseline - (12 * u),
    right: x + textWidth,
    bottom: subBaseline + (3 * u),
  }
}

/** Title (top left) with the elapsed time at the flown point under it, over a scrim fading from the top edge. */
export function drawRibbonHeader(
  ctx: VideoContext2D,
  layout: RibbonLayout,
  elapsedSec: number | null,
  options: ShareVideoOptions,
  width: number,
) {
  const u = layout.unit
  ctx.save()
  drawScrim(ctx, {
    kind: 'linear',
    top: 0,
    bottom: 130 * u,
    strongEnd: 'top',
    alpha: TOP_SCRIM_ALPHA 
  }, options, width)
  ctx.fillStyle = overlayTextColor(options)
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  applyTextShadow(ctx, options, width)
  if (options.title) {
    setFont(ctx, 700, 22 * u, options.fonts.text)
    ctx.fillText(truncateText(options.title, layout.title.maxWidth, v => ctx.measureText(v).width), layout.title.x, layout.title.baseline)
  }
  if (elapsedSec !== null) {
    ctx.globalAlpha = SUBTITLE_ALPHA
    setFont(ctx, 500, 12 * u, options.fonts.numeric)
    ctx.fillText(formatShareDuration(elapsedSec), layout.title.x, layout.title.subBaseline)
  }
  ctx.restore()
}

/** Arrow pointing up, tip at (x, tipY); the track color. */
function drawUpArrow(ctx: VideoContext2D, x: number, tipY: number, u: number, color: string) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 2.2 * u
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(x, tipY + (11 * u))
  ctx.lineTo(x, tipY)
  ctx.moveTo(x - (4.5 * u), tipY + (4.5 * u))
  ctx.lineTo(x, tipY)
  ctx.lineTo(x + (4.5 * u), tipY + (4.5 * u))
  ctx.stroke()
  ctx.restore()
}

function drawMetersValue(ctx: VideoContext2D, layout: RibbonLayout, meters: number, slot: number, options: ShareVideoOptions, offsetY: number, alpha: number) {
  const u = layout.unit
  const left = layout.card.x + layout.pad.x
  ctx.save()
  ctx.globalAlpha = alpha
  setFont(ctx, 700, 30 * u, options.fonts.numeric)
  fillFixedTextRight(ctx, formatShareMeters(meters), left + slot, layout.valueBaseline + offsetY)
  ctx.globalAlpha = alpha * AXIS_ALPHA
  setFont(ctx, 500, 14 * u, options.fonts.numeric)
  ctx.fillText(' m', left + slot, layout.valueBaseline + offsetY)
  ctx.restore()
}

/** The big number row on the card's left: the altitude, which gives way to the total ascent and an up arrow once the walk ends. */
function drawValueRow(
  ctx: VideoContext2D,
  layout: RibbonLayout,
  reading: RibbonReading,
  peakM: number,
  ascent: RibbonAscent | null,
  options: ShareVideoOptions,
) {
  const u = layout.unit
  const left = layout.card.x + layout.pad.x
  const rowHeight = 30 * u
  const swap: AscentTransitionState | null = ascent && ascent.t > 0 ? ascentTransitionState(ascent.t) : null

  // Each number gets its own slot, as wide as the widest value it reaches, so its unit never shifts while it changes
  // and a short ascent starts at the card edge instead of behind the gap a longer altitude would have needed.
  setFont(ctx, 700, 30 * u, options.fonts.numeric)
  const slot = measureFixedText(ctx, formatShareMeters(peakM))
  const ascentSlot = ascent
    ? Math.max(
      measureFixedText(ctx, formatShareMeters(ascent.totalM)),
      measureFixedText(ctx, formatShareMeters(Math.ceil(ascent.totalM * (1 + ASCENT_COUNT_OVERSHOOT)))),
    )
    : 0
  setFont(ctx, 500, 14 * u, options.fonts.numeric)
  const unitWidth = ctx.measureText(' m').width
  const arrowX = left + ascentSlot + unitWidth + (14 * u)

  if (!swap || !ascent) {
    if (reading.elevationM !== null) {
      drawMetersValue(ctx, layout, reading.elevationM, slot, options, 0, 1)
    }
    return
  }

  // Everything that slides is cut to this row, so it looks like dropping out of / rising into the card.
  ctx.save()
  ctx.beginPath()
  ctx.rect(left - (2 * u), layout.valueBaseline - (rowHeight * 0.95), Math.max(slot, ascentSlot) + unitWidth + (28 * u), rowHeight * 1.15)
  ctx.clip()
  if (reading.elevationM !== null && swap.elevation.alpha > 0) {
    drawMetersValue(ctx, layout, reading.elevationM, slot, options, swap.elevation.shift * rowHeight, swap.elevation.alpha)
  }
  if (swap.count.alpha > 0) {
    drawMetersValue(ctx, layout, ascent.totalM * swap.count.factor, ascentSlot, options, swap.count.shift * rowHeight * 0.5, swap.count.alpha)
  }
  if (swap.arrow.alpha > 0) {
    ctx.globalAlpha = swap.arrow.alpha
    drawUpArrow(ctx, arrowX, layout.valueBaseline - (12 * u) + (swap.arrow.rise * rowHeight), u, options.trackColor)
  }
  ctx.restore()
}

function drawReadouts(
  ctx: VideoContext2D,
  layout: RibbonLayout,
  reading: RibbonReading,
  totalKm: number,
  peakM: number,
  ascent: RibbonAscent | null,
  options: ShareVideoOptions,
) {
  const u = layout.unit
  const right = layout.card.x + layout.card.width - layout.pad.x
  ctx.textAlign = 'left'
  ctx.fillStyle = overlayTextColor(options)

  drawValueRow(ctx, layout, reading, peakM, ascent, options)
  ctx.textAlign = 'left'

  // Walked / total km, right aligned; the walked part is the track color.
  setFont(ctx, 500, 13 * u, options.fonts.numeric)
  const total = ` / ${formatShareDistanceKm(totalKm)} km`
  const totalWidth = ctx.measureText(total).width
  ctx.save()
  ctx.globalAlpha = 0.85
  ctx.fillText(total, right - totalWidth, layout.valueBaseline)
  ctx.restore()
  setFont(ctx, 700, 13 * u, options.fonts.numeric)
  ctx.fillStyle = options.trackColor
  fillFixedTextRight(ctx, formatShareDistanceKm(reading.walkedKm), right - totalWidth, layout.valueBaseline)
}

function drawPeak(
  ctx: VideoContext2D,
  layout: RibbonLayout,
  peak: ElevationSample,
  peakY: number,
  totalKm: number,
  options: ShareVideoOptions,
) {
  const u = layout.unit
  const x = distanceToX(peak.distanceKm, totalKm, layout.chart)
  const base = peakY - (6 * u)
  ctx.fillStyle = overlayTextColor(options)
  ctx.beginPath()
  ctx.moveTo(x - (4 * u), base)
  ctx.lineTo(x, base - (7 * u))
  ctx.lineTo(x + (4 * u), base)
  ctx.closePath()
  ctx.fill()
  setFont(ctx, 500, AUX_FONT * u, options.fonts.numeric)
  const text = `${formatShareMeters(peak.elevationM)} m`
  const textWidth = ctx.measureText(text).width
  const chartRight = layout.chart.x + layout.chart.width
  const flip = x + (9 * u) + textWidth > chartRight
  ctx.textAlign = flip ? 'right' : 'left'
  ctx.fillText(text, flip ? x - (9 * u) : x + (9 * u), base)
}

/** The profile in canvas coordinates; it only changes with the activity and the frame size, so it is computed once. */
export interface RibbonProfile {
  points: ProfilePoint[];
  range: ElevationRange;
  peak: ElevationSample;
}

export function prepareRibbonProfile(layout: RibbonLayout, data: ShareRenderData, totalKm: number): RibbonProfile {
  const { elevations, peak } = resampleProfile(data.elevationSamples, totalKm)
  const range = elevationRange(elevations, peak.elevationM)
  return {
    points: profilePoints(elevations, range, layout.chart),
    range,
    peak,
  }
}

/** A soft light bar over the filled part of the profile (clipped to it), at `sweep.position` of the plot width. */
function drawSweep(
  ctx: VideoContext2D,
  layout: RibbonLayout,
  points: ProfilePoint[],
  bottom: number,
  sweep: AscentTransitionState['sweep'],
  options: ShareVideoOptions,
) {
  const { chart, unit: u } = layout
  const centerX = chart.x + (chart.width * sweep.position)
  ctx.save()
  areaPath(ctx, points, bottom)
  ctx.clip()
  ctx.fillStyle = overlayTextColor(options)
  // Thin side-by-side slices whose alpha follows a bell curve read as one soft glow, with no hard band edges.
  const half = SWEEP_HALF_WIDTH * u
  const sliceWidth = (half * 2) / SWEEP_SLICES
  for (let i = 0; i < SWEEP_SLICES; i++) {
    const x = centerX - half + (i * sliceWidth)
    const offset = (x + (sliceWidth / 2) - centerX) / half
    ctx.globalAlpha = SWEEP_ALPHA * sweep.alpha * Math.exp(-4 * offset * offset)
    ctx.fillRect(x, chart.y - (20 * u), sliceWidth + 0.5, chart.height + (40 * u))
  }
  ctx.restore()
}

function drawProfile(
  ctx: VideoContext2D,
  layout: RibbonLayout,
  data: ShareRenderData,
  profile: RibbonProfile,
  reading: RibbonReading,
  totalKm: number,
  sweep: AscentTransitionState['sweep'] | null,
  options: ShareVideoOptions,
) {
  const u = layout.unit
  const { chart } = layout
  const { points, range, peak } = profile
  const bottom = chart.y + chart.height
  const cursorX = distanceToX(reading.walkedKm, totalKm, chart)
  const cursorElevation = interpolateElevation(data.elevationSamples, reading.walkedKm) ?? peak.elevationM
  const cursorY = elevationToY(cursorElevation, range, chart)
  const text = overlayTextColor(options)

  ctx.save()
  ctx.fillStyle = text
  ctx.strokeStyle = text
  ctx.lineJoin = 'round'
  ctx.globalAlpha = FAINT_FILL_ALPHA
  areaPath(ctx, points, bottom)
  ctx.fill()
  ctx.globalAlpha = FAINT_LINE_ALPHA
  ctx.lineWidth = 1.5 * u
  linePath(ctx, points)
  ctx.stroke()
  ctx.restore()

  if (cursorX > chart.x) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(chart.x, chart.y - (20 * u), cursorX - chart.x, chart.height + (40 * u))
    ctx.clip()
    ctx.fillStyle = options.trackColor
    ctx.strokeStyle = options.trackColor
    ctx.lineJoin = 'round'
    ctx.globalAlpha = DONE_FILL_ALPHA
    areaPath(ctx, points, bottom)
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.lineWidth = 2.2 * u
    linePath(ctx, points)
    ctx.stroke()
    if (sweep && sweep.alpha > 0) {
      drawSweep(ctx, layout, points, bottom, sweep, options)
    }
    ctx.restore()
  }

  ctx.save()
  ctx.strokeStyle = text
  ctx.globalAlpha = 0.6
  ctx.lineWidth = 1 * u
  ctx.setLineDash([3 * u, 3 * u])
  ctx.beginPath()
  ctx.moveTo(cursorX, chart.y)
  ctx.lineTo(cursorX, bottom)
  ctx.stroke()
  ctx.restore()

  ctx.save()
  ctx.beginPath()
  ctx.arc(cursorX, cursorY, 4.5 * u, 0, Math.PI * 2)
  ctx.fillStyle = options.trackColor
  ctx.fill()
  ctx.lineWidth = 2 * u
  ctx.strokeStyle = text
  ctx.stroke()
  ctx.restore()

  ctx.save()
  drawPeak(ctx, layout, peak, elevationToY(peak.elevationM, range, chart), totalKm, options)
  ctx.restore()
  return peak.elevationM
}

/** The bottom card: current elevation (the total ascent once the swap `ascent` describes has run), walked / total km, the elevation profile and its axis. */
export function drawRibbonCard(
  ctx: VideoContext2D,
  layout: RibbonLayout,
  data: ShareRenderData,
  profile: RibbonProfile,
  reading: RibbonReading,
  totalKm: number,
  ascent: RibbonAscent | null,
  options: ShareVideoOptions,
) {
  ctx.save()
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = overlayShadeColor(options, CARD_ALPHA)
  roundedRectPath(ctx, layout.card, layout.radius)
  ctx.fill()

  const sweep = ascent && ascent.t > 0 ? ascentTransitionState(ascent.t).sweep : null
  const peakM = drawProfile(ctx, layout, data, profile, reading, totalKm, sweep, options)
  drawReadouts(ctx, layout, reading, totalKm, peakM, ascent, options)

  const u = layout.unit
  ctx.fillStyle = overlayTextColor(options)
  ctx.globalAlpha = AXIS_ALPHA
  setFont(ctx, 500, AUX_FONT * u, options.fonts.numeric)
  ctx.textAlign = 'left'
  ctx.fillText('0 km', layout.chart.x, layout.axisBaseline)
  ctx.textAlign = 'right'
  ctx.fillText(`${formatShareDistanceKm(totalKm)} km`, layout.chart.x + layout.chart.width, layout.axisBaseline)
  ctx.restore()
}
