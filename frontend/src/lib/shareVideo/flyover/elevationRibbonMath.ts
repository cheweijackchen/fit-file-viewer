import { interpolateElevation } from './flyoverOverlayKit'
import type { ElevationSample } from '../../shareImage/types'
import { frameUnit, isPortrait } from '../videoSize'

export interface ProfilePoint {
  x: number;
  y: number;
}

export interface ElevationRange {
  min: number;
  max: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RibbonLayout {
  /** Scale from the 405-wide design units to the frame. */
  unit: number;
  card: Rect;
  radius: number;
  pad: { x: number; top: number; bottom: number; };
  /** Baseline of the big elevation number and of the walked / total km line. */
  valueBaseline: number;
  /** Plot rectangle of the profile. */
  chart: Rect;
  axisBaseline: number;
  title: { x: number; baseline: number; subBaseline: number; maxWidth: number; };
}

const DESIGN_WIDTH = 405
/** Card width (design units) in a landscape frame, where it sits in the bottom left corner. */
const LANDSCAPE_CARD_WIDTH = 290
/** Plot height and room above it for the peak label: the 9:16 card would take half of a shorter frame. */
const PORTRAIT_PLOT = {
  chartHeight: 96,
  peakGap: 24,
}
const SQUARE_PLOT = {
  chartHeight: 44,
  peakGap: 18,
}
const LANDSCAPE_PLOT = {
  chartHeight: 72,
  peakGap: 20,
}
const PROFILE_POINTS = 120
/** Share of the plot height kept free above the peak and below the lowest point. */
const PLOT_TOP_PAD = 0.04
const PLOT_BOTTOM_PAD = 0.04
const MIN_SPAN_M = 20

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0))
}

/** Profile cut into `count` evenly spaced elevations over 0..totalKm, plus the true peak (which the cut might miss). */
export function resampleProfile(samples: readonly ElevationSample[], totalKm: number, count = PROFILE_POINTS) {
  const elevations: number[] = []
  for (let i = 0; i < count; i++) {
    const km = (totalKm * i) / (count - 1)
    elevations.push(interpolateElevation(samples, km) ?? 0)
  }
  const peak = samples.reduce<ElevationSample>((best, s) => (s.elevationM > best.elevationM ? s : best), samples[0])
  return {
    elevations,
    peak 
  }
}

export function elevationRange(elevations: readonly number[], peakM: number): ElevationRange {
  const min = Math.min(...elevations)
  const max = Math.max(peakM, ...elevations)
  return max - min < MIN_SPAN_M
    ? {
      min: max - MIN_SPAN_M,
      max 
    }
    : {
      min,
      max 
    }
}

/** Y of `elevationM` inside `chart` (higher = nearer the top). */
export function elevationToY(elevationM: number, range: ElevationRange, chart: Rect): number {
  const ratio = clamp01((elevationM - range.min) / (range.max - range.min))
  const top = chart.y + (chart.height * PLOT_TOP_PAD)
  const bottom = chart.y + (chart.height * (1 - PLOT_BOTTOM_PAD))
  return bottom - ((bottom - top) * ratio)
}

export function distanceToX(km: number, totalKm: number, chart: Rect): number {
  return chart.x + (chart.width * (totalKm > 0 ? clamp01(km / totalKm) : 0))
}

export function profilePoints(elevations: readonly number[], range: ElevationRange, chart: Rect): ProfilePoint[] {
  const last = Math.max(1, elevations.length - 1)
  return elevations.map((elevation, i) => ({
    x: chart.x + ((chart.width * i) / last),
    y: elevationToY(elevation, range, chart),
  }))
}

/** Card, chart and text positions for a frame; the design is drawn at 405 wide and scaled by `width / 405`. */
export function planRibbonLayout(size: { width: number; height: number; }, hasTitle: boolean): RibbonLayout {
  const u = frameUnit(size, DESIGN_WIDTH)
  const landscape = size.width > size.height
  const plot = isPortrait(size) ? PORTRAIT_PLOT : (landscape ? LANDSCAPE_PLOT : SQUARE_PLOT)
  const margin = 16 * u
  const pad = {
    x: 16 * u,
    top: 14 * u,
    bottom: 12 * u 
  }
  const headerHeight = 34 * u
  const chartHeight = plot.chartHeight * u
  /** Room between header and plot for the peak label. */
  const peakGap = plot.peakGap * u
  const axisHeight = 14 * u
  const axisGap = 10 * u
  const cardWidth = landscape ? LANDSCAPE_CARD_WIDTH * u : size.width - (margin * 2)
  const cardHeight = pad.top + headerHeight + peakGap + chartHeight + axisGap + axisHeight + pad.bottom
  const card = {
    x: margin,
    y: size.height - (20 * u) - cardHeight,
    width: cardWidth,
    height: cardHeight 
  }
  const chart = {
    x: card.x + pad.x,
    y: card.y + pad.top + headerHeight + peakGap,
    width: cardWidth - (pad.x * 2),
    height: chartHeight 
  }
  return {
    unit: u,
    card,
    radius: 8 * u,
    pad,
    valueBaseline: card.y + pad.top + (30 * u * 0.85),
    chart,
    axisBaseline: chart.y + chart.height + axisGap + (axisHeight * 0.8),
    title: {
      x: 22 * u,
      // A landscape frame keeps the title over its card, clear of the route.
      maxWidth: landscape ? cardWidth : size.width - (44 * u),
      baseline: hasTitle ? (22 + 20) * u : 0,
      subBaseline: hasTitle ? (22 + 20 + 20) * u : (22 + 14) * u,
    },
  }
}
