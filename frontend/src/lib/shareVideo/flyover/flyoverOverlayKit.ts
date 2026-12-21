import { travelProgress } from './flyoverCamera'
import { overlayShadeColor } from './flyoverStatsText'
import { computeFlyoverSegments, type FlyoverSegments } from './flyoverTimeline'
import { createLocalFrame, toLocal } from './geo'
import type { ShareRenderData } from '../../shareImage/types'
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

/**
 * Sets the drop shadow every overlay text uses. Shadow blur ignores the transform, so it follows the canvas / video
 * width ratio (preview canvases are smaller). Call inside `ctx.save()` / `ctx.restore()`.
 */
export function applyTextShadow(ctx: VideoContext2D, options: ShareVideoOptions, videoWidth: number) {
  const canvasWidth = ctx.canvas?.width
  const scale = typeof canvasWidth === 'number' && canvasWidth > 0 ? canvasWidth / videoWidth : 1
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
  /** Projected route; `path.pointAt(progress)` is the moving point in local meters. */
  path: PathProgress;
  /** Activity series scaled to the official totals; null when the file has no per-point timeline. */
  series: ActivitySeries | null;
  /** Share (0..1) of the route the camera has flown at video time `tMs`, with the same speed ramps as the camera. */
  progressAt: (tMs: number) => number;
  /** Segment of the track at `progress` (0..1 of the route flown). */
  segmentAt: (progress: number) => PathSegmentPosition;
  /** Sample (time, distance, altitude, heart rate…) at `progress`; null without a timeline. */
  sampleAt: (progress: number) => ActivitySample | null;
}

/** Everything an overlay needs to read the activity at a given route progress. */
export function createOverlaySampler(data: ShareRenderData, durationMs: number): OverlaySampler {
  const series = data.timeline && data.timeline.length === data.trackPoints.length
    ? createActivitySeries(data.timeline, {
      distanceKm: data.stats.distanceKm,
      durationSec: data.stats.durationSec,
      ascentM: data.stats.ascentM,
      maxElevationM: data.stats.maxElevationM,
    })
    : null
  const path = createPathProgress(projectTrack(data))
  const segmentAt = (progress: number) => path.segmentAt(progress)
  const segments = computeFlyoverSegments(durationMs)
  return {
    segments,
    progressAt: tMs => travelProgress(clamp01((tMs - segments.introEnd) / Math.max(1, segments.travelEnd - segments.introEnd))),
    path,
    series,
    segmentAt,
    sampleAt(progress) {
      if (!series) {
        return null
      }
      const { index, local } = segmentAt(progress)
      return series.sampleAt(index, local)
    },
  }
}
