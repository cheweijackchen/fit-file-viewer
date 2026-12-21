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

/** Title (top left) with the total time and distance under it, over a scrim fading from the top edge. */
export function drawRibbonHeader(
  ctx: VideoContext2D,
  layout: RibbonLayout,
  data: ShareRenderData,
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
  const maxWidth = width - (layout.title.x * 2)
  if (options.title) {
    setFont(ctx, 700, 22 * u, options.fonts.text)
    ctx.fillText(truncateText(options.title, maxWidth, v => ctx.measureText(v).width), layout.title.x, layout.title.baseline)
  }
  ctx.globalAlpha = SUBTITLE_ALPHA
  setFont(ctx, 500, 12 * u, options.fonts.numeric)
  const sub = `${formatShareDuration(data.stats.durationSec)} · ${formatShareDistanceKm(data.stats.distanceKm)} km`
  ctx.fillText(sub, layout.title.x, layout.title.subBaseline)
  ctx.restore()
}

function drawReadouts(
  ctx: VideoContext2D,
  layout: RibbonLayout,
  reading: RibbonReading,
  totalKm: number,
  peakM: number,
  options: ShareVideoOptions,
) {
  const u = layout.unit
  const left = layout.card.x + layout.pad.x
  const right = layout.card.x + layout.card.width - layout.pad.x
  ctx.textAlign = 'left'
  ctx.fillStyle = overlayTextColor(options)

  // Current elevation: a slot as wide as the highest value, so the unit never shifts.
  const valueSize = 30 * u
  setFont(ctx, 700, valueSize, options.fonts.numeric)
  const slot = measureFixedText(ctx, formatShareMeters(peakM))
  if (reading.elevationM !== null) {
    fillFixedTextRight(ctx, formatShareMeters(reading.elevationM), left + slot, layout.valueBaseline)
    ctx.save()
    ctx.globalAlpha = AXIS_ALPHA
    setFont(ctx, 500, 14 * u, options.fonts.numeric)
    ctx.fillText(' m', left + slot, layout.valueBaseline)
    ctx.restore()
  }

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

function drawProfile(
  ctx: VideoContext2D,
  layout: RibbonLayout,
  data: ShareRenderData,
  profile: RibbonProfile,
  reading: RibbonReading,
  totalKm: number,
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

/** The bottom card: current elevation, walked / total km, the elevation profile and its axis. */
export function drawRibbonCard(
  ctx: VideoContext2D,
  layout: RibbonLayout,
  data: ShareRenderData,
  profile: RibbonProfile,
  reading: RibbonReading,
  totalKm: number,
  options: ShareVideoOptions,
) {
  ctx.save()
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = overlayShadeColor(options, CARD_ALPHA)
  roundedRectPath(ctx, layout.card, layout.radius)
  ctx.fill()

  const peakM = drawProfile(ctx, layout, data, profile, reading, totalKm, options)
  drawReadouts(ctx, layout, reading, totalKm, peakM, options)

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
