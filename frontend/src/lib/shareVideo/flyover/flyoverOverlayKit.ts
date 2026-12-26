import { overlayShadeColor } from './flyoverStatsText'
import { computeFlyoverSegments, type FlyoverClosingWindow, type FlyoverSegments, getClosingWindow } from './flyoverTimeline'
import { createLocalFrame, toLocal } from './geo'
import { createTravelPacing } from './travelPacing'
import type { ElevationSample, ShareRenderData } from '../../shareImage/types'
import { type ActivitySample, type ActivitySeries, createActivitySeries } from '../activitySeries'
import { createPathProgress, type PathPoint, type PathProgress, type PathSegmentPosition } from '../pathProgress'
import { clamp01 } from '../timeline'
import type { ShareVideoOptions, VideoContext2D } from '../types'

/** Dark gradient behind overlay text: a band fading from one edge, or a radial spot. */
export type ScrimPlan =
  | { kind: 'linear'; top: number; bottom: number; strongEnd: 'top' | 'bottom'; alpha: number; }
  | { kind: 'radial'; cx: number; cy: number; radius: number; alpha: number; }

const SHADOW_ALPHA = 0.7
const SHADOW_BLUR = 14
const SHADOW_OFFSET_Y = 2

/** Fills `scrim` (shade color = the dark background color of `options`); `width` = frame width for linear bands. */
export function drawScrim(ctx: VideoContext2D, scrim: ScrimPlan, options: ShareVideoOptions, width: number) {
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

/** Canvas width of the video frame, for contexts where the frame is only part of the canvas. */
const frameWidths = new WeakMap<VideoContext2D, number>()

/** Runs `draw` with the video frame declared to be `frameWidth` canvas pixels wide instead of the whole canvas. */
export function withFrameWidth(ctx: VideoContext2D, frameWidth: number, draw: () => void) {
  frameWidths.set(ctx, frameWidth)
  try {
    draw()
  } finally {
    frameWidths.delete(ctx)
  }
}

/** Canvas pixels per video unit (preview canvases are smaller than the video). */
export function canvasScale(ctx: VideoContext2D, videoWidth: number): number {
  const width = frameWidths.get(ctx) ?? ctx.canvas?.width
  return typeof width === 'number' && width > 0 ? width / videoWidth : 1
}

/**
 * Sets the drop shadow every overlay text uses. Shadow blur ignores the transform, so it follows the canvas / video
 * width ratio (preview canvases are smaller). Call inside `ctx.save()` / `ctx.restore()`.
 */
export function applyTextShadow(ctx: VideoContext2D, options: ShareVideoOptions, videoWidth: number) {
  const scale = canvasScale(ctx, videoWidth)
  ctx.shadowColor = overlayShadeColor(options, SHADOW_ALPHA)
  ctx.shadowBlur = SHADOW_BLUR * scale
  ctx.shadowOffsetY = SHADOW_OFFSET_Y * scale
}

/** Local meters of the GPS track, in the same projection as the flyover route, so distance fractions match it. */
export function projectTrack(data: ShareRenderData): PathPoint[] {
  const { trackPoints } = data
  if (trackPoints.length === 0) {
    return []
  }
  const frame = createLocalFrame(trackPoints[0].lat, trackPoints[0].lng)
  return trackPoints.map(p => toLocal(p.lat, p.lng, frame))
}

export interface OverlaySampler {
  /** Time points of the five-part timeline (intro, travel, outro) of this video length. */
  segments: FlyoverSegments;
  /** When the live values turn into the closing ones. */
  closing: FlyoverClosingWindow;
  /** Projected route; `path.pointAt(progress)` is the moving point in local meters. */
  path: PathProgress;
  /** Activity series scaled to the official totals; null when the file has no per-point timeline. */
  series: ActivitySeries | null;
  /** Share (0..1) of the route the camera has flown at video time `tMs`, paced the same way as the camera. */
  progressAt: (tMs: number) => number;
  /**
   * Segment of the track at `progress` (0..1 of the route flown). Pass the video time for readings: when pacing by
   * time they follow the clock at `tMs`, which runs on while the point stands still.
   */
  segmentAt: (progress: number, tMs?: number) => PathSegmentPosition;
  /** Sample (time, distance, altitude, heart rate…) there; null without a timeline. */
  sampleAt: (progress: number, tMs?: number) => ActivitySample | null;
}

/** Everything an overlay needs to read the activity at a given route progress. */
export function createOverlaySampler(
  data: ShareRenderData,
  durationMs: number,
  timing: Pick<ShareVideoOptions, 'flyoverParts' | 'travelPacing'> = {},
): OverlaySampler {
  const series = data.timeline && data.timeline.length === data.trackPoints.length
    ? createActivitySeries(data.timeline, {
      distanceKm: data.stats.distanceKm,
      durationSec: data.stats.durationSec,
      ascentM: data.stats.ascentM ?? 0,
      maxElevationM: data.stats.maxElevationM,
    })
    : null
  const path = createPathProgress(projectTrack(data))
  const segments = computeFlyoverSegments(durationMs, timing.flyoverParts)
  const pacing = createTravelPacing(data, timing.travelPacing)
  const tauAt = (tMs: number) => clamp01((tMs - segments.introEnd) / Math.max(1, segments.travelEnd - segments.introEnd))
  const segmentAt = (progress: number, tMs?: number) => (
    (tMs === undefined ? null : pacing.positionAt(tauAt(tMs))) ?? path.segmentAt(progress)
  )
  return {
    segments,
    closing: getClosingWindow(segments),
    progressAt: tMs => pacing.progressAt(tauAt(tMs)),
    path,
    series,
    segmentAt,
    sampleAt(progress, tMs) {
      if (!series) {
        return null
      }
      const { index, local } = segmentAt(progress, tMs)
      return series.sampleAt(index, local)
    },
  }
}

/** Elevation at `km` along the profile (linear between samples, clamped to its ends); null for an empty profile. */
export function interpolateElevation(samples: readonly ElevationSample[], km: number): number | null {
  if (samples.length === 0) {
    return null
  }
  if (km <= samples[0].distanceKm) {
    return samples[0].elevationM
  }
  const last = samples[samples.length - 1]
  if (km >= last.distanceKm) {
    return last.elevationM
  }
  let low = 0
  let high = samples.length - 1
  while (high - low > 1) {
    const mid = (low + high) >> 1
    if (samples[mid].distanceKm <= km) {
      low = mid
    } else {
      high = mid
    }
  }
  const a = samples[low]
  const b = samples[high]
  const span = b.distanceKm - a.distanceKm
  return span <= 0 ? b.elevationM : a.elevationM + (((km - a.distanceKm) / span) * (b.elevationM - a.elevationM))
}

/** Path of a rounded rectangle (not filled or stroked). */
export function roundedRectPath(ctx: VideoContext2D, { x, y, width, height }: { x: number; y: number; width: number; height: number; }, radius: number) {
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + width, y, x + width, y + height, radius)
  ctx.arcTo(x + width, y + height, x, y + height, radius)
  ctx.arcTo(x, y + height, x, y, radius)
  ctx.arcTo(x, y, x + width, y, radius)
  ctx.closePath()
}
