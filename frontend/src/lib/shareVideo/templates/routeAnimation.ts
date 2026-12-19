import { projectTrack } from '../../shareImage/projection'
import { buildShareStatItems, type StatItem } from '../../shareImage/statItems'
import type { ShareRenderData } from '../../shareImage/types'
import { drawVideoBackground } from '../background'
import { createPathProgress } from '../pathProgress'
import { easeOutCubic, phaseProgress, popScale } from '../timeline'
import type {
  ShareStatKey,
  ShareVideoOptions,
  VideoContext2D,
  VideoDurationRange,
  VideoFrameRenderer,
} from '../types'

/**
 * Shared animation of the "route reveal" video templates: intro, distance-uniform marker travel,
 * a pop of route + stats and a hold. A template only supplies its stats block (see StatsBlockFactory).
 */

export const ROUTE_VIDEO_WIDTH = 1080
export const ROUTE_VIDEO_HEIGHT = 1920
export const ROUTE_VIDEO_FPS = 30
export const ROUTE_VIDEO_SIZE = {
  width: ROUTE_VIDEO_WIDTH,
  height: ROUTE_VIDEO_HEIGHT,
} as const

const INTRO_END_MS = 500
const POP_MS = 600
// Pop plus the hold after it stay fixed, so the slider only changes how long the marker travels.
const HOLD_MS = 2900
export const ROUTE_VIDEO_DURATION: VideoDurationRange = {
  minMs: 6000,
  maxMs: 30000,
  stepMs: 1000,
  defaultMs: 10000,
}

export const ROUTE_MARGIN_X = 150
const ROUTE_TOP = 180
const ROUTE_TOP_WITH_TITLE = 280
const ROUTE_BOTTOM = 1060
export const STATS_AREA_TOP = 1110
export const STATS_AREA_HEIGHT = 590
const TITLE_SIZE = 52
const TITLE_BASELINE_Y = 230

const TRAVELLED_LINE_WIDTH = 18
const BASE_LINE_WIDTH = TRAVELLED_LINE_WIDTH * 4
const START_DOT_RADIUS = 16
// The marker's coloured ring matches the travelled route's stroke.
const MARKER_RING_WIDTH = TRAVELLED_LINE_WIDTH
// The white centre is at least as wide as the base stroke, so the marker reads on top of it.
const MARKER_RADIUS = (BASE_LINE_WIDTH / 2) + (MARKER_RING_WIDTH / 2)
const MARKER_OUTER_RADIUS = MARKER_RADIUS + (MARKER_RING_WIDTH / 2)
const MARKER_GLOW_BLUR = 36
// Room for the marker and its glow at the route's edge, so nothing is cut off while popping.
const ROUTE_PADDING = Math.ceil(MARKER_OUTER_RADIUS + (MARKER_GLOW_BLUR / 2))
const IMAGE_BASE_ALPHA = 0.5
const INTRO_START_SCALE = 0.94
const POP_PEAK = 1.12

type StatItemKey = keyof ReturnType<typeof buildShareStatItems>

const STAT_ITEM_KEYS: Record<ShareStatKey, StatItemKey> = {
  distance: 'distance',
  ascent: 'ascent',
  duration: 'time',
  pace: 'pace',
  speed: 'avgSpeed',
  avgHeartRate: 'heartRate',
  maxElevation: 'maxElevation',
}

export interface Point {
  x: number;
  y: number;
}

export interface RouteBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A stat with the key it was requested by (templates can pick per-stat decorations such as icons). */
export interface KeyedStatItem {
  key: ShareStatKey;
  item: StatItem;
}

/** What a template draws below the route; it pops (scales) together with the route. */
export interface StatsBlock {
  /** Scale origin for the pop. */
  center: Point;
  draw: (ctx: VideoContext2D) => void;
}

export type StatsBlockFactory = (stats: KeyedStatItem[], options: ShareVideoOptions) => StatsBlock

export interface RouteAnimationConfig {
  createStatsBlock: StatsBlockFactory;
  /** Route area; defaults to the full-width box above the stats area. */
  routeBox?: (hasTitle: boolean) => RouteBox;
}

export function defaultRouteBox(hasTitle: boolean): RouteBox {
  const top = hasTitle ? ROUTE_TOP_WITH_TITLE : ROUTE_TOP
  return {
    x: ROUTE_MARGIN_X,
    y: top,
    width: ROUTE_VIDEO_WIDTH - (ROUTE_MARGIN_X * 2),
    height: ROUTE_BOTTOM - top,
  }
}

function scaleAround(ctx: VideoContext2D, center: Point, scale: number) {
  ctx.translate(center.x, center.y)
  ctx.scale(scale, scale)
  ctx.translate(-center.x, -center.y)
}

function strokePath(ctx: VideoContext2D, points: Point[]) {
  ctx.beginPath()
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
  ctx.stroke()
}

function fillCircle(ctx: VideoContext2D, center: Point, radius: number) {
  ctx.beginPath()
  ctx.arc(center.x, center.y, radius, 0, Math.PI * 2)
  ctx.fill()
}

export function resolveKeyedStats(data: ShareRenderData, options: ShareVideoOptions): KeyedStatItem[] {
  const items = buildShareStatItems(data.stats, options.labels)
  return options.statKeys.flatMap((key) => {
    const item = items[STAT_ITEM_KEYS[key]]
    return item === null ? [] : [{
      key,
      item 
    }]
  })
}

/**
 * The marker moves at LINEAR speed over distance (uniform speed, as requested), so equal path
 * lengths take equal time regardless of how dense the GPS samples are.
 */
export function createRouteAnimationRenderer(
  data: ShareRenderData,
  options: ShareVideoOptions,
  config: RouteAnimationConfig,
): VideoFrameRenderer {
  const durationMs = Math.min(ROUTE_VIDEO_DURATION.maxMs, Math.max(ROUTE_VIDEO_DURATION.minMs, options.durationMs))
  const popEndMs = durationMs - HOLD_MS
  const travelEndMs = popEndMs - POP_MS
  const frame = ROUTE_VIDEO_SIZE
  const hasTitle = options.title !== null && options.title !== ''
  const routeBox = (config.routeBox ?? defaultRouteBox)(hasTitle)
  const points = projectTrack(data.trackPoints, routeBox, ROUTE_PADDING)
  const path = createPathProgress(points)
  const routeCenter: Point = {
    x: routeBox.x + (routeBox.width / 2),
    y: routeBox.y + (routeBox.height / 2),
  }

  const statsBlock = config.createStatsBlock(resolveKeyedStats(data, options), options)
  const baseRouteColor = options.baseRouteColors[options.background.kind]
  const baseRouteAlpha = options.background.kind === 'image' ? IMAGE_BASE_ALPHA : 1

  function drawRoute(ctx: VideoContext2D, travel: number) {
    if (points.length === 0) {
      return
    }
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    if (points.length > 1) {
      ctx.save()
      ctx.globalAlpha *= baseRouteAlpha
      ctx.strokeStyle = baseRouteColor
      ctx.lineWidth = BASE_LINE_WIDTH
      strokePath(ctx, points)
      ctx.restore()

      const travelled = path.partialPath(travel)
      if (travelled.length > 1 && travel > 0) {
        ctx.strokeStyle = options.trackColor
        ctx.lineWidth = TRAVELLED_LINE_WIDTH
        strokePath(ctx, travelled)
      }
    }

    ctx.fillStyle = options.trackColor
    fillCircle(ctx, points[0], START_DOT_RADIUS)

    const marker = path.pointAt(travel)
    ctx.save()
    ctx.shadowColor = options.trackColor
    ctx.shadowBlur = MARKER_GLOW_BLUR
    ctx.fillStyle = options.trackColor
    fillCircle(ctx, marker, MARKER_OUTER_RADIUS)
    ctx.restore()
    ctx.fillStyle = options.trackColor
    fillCircle(ctx, marker, MARKER_OUTER_RADIUS)
    ctx.fillStyle = options.markerColor
    fillCircle(ctx, marker, MARKER_RADIUS - (MARKER_RING_WIDTH / 2))
    ctx.restore()
  }

  function drawTitle(ctx: VideoContext2D) {
    if (!options.title) {
      return
    }
    ctx.save()
    ctx.fillStyle = options.textColor
    ctx.font = `700 ${TITLE_SIZE}px ${options.fonts.text}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(options.title, ROUTE_VIDEO_WIDTH / 2, TITLE_BASELINE_Y, ROUTE_VIDEO_WIDTH - (ROUTE_MARGIN_X * 2))
    ctx.restore()
  }

  return {
    durationMs,
    drawFrame(ctx, tMs) {
      const t = Math.min(durationMs, Math.max(0, Number.isFinite(tMs) ? tMs : 0))
      const intro = easeOutCubic(phaseProgress(t, 0, INTRO_END_MS))
      const travel = phaseProgress(t, INTRO_END_MS, travelEndMs)
      const pop = popScale(phaseProgress(t, travelEndMs, popEndMs), POP_PEAK)
      const introScale = INTRO_START_SCALE + ((1 - INTRO_START_SCALE) * intro)
      const scale = introScale * pop

      drawVideoBackground(ctx, options.background, frame, options.backgroundColors)

      ctx.save()
      ctx.globalAlpha = intro
      drawTitle(ctx)

      ctx.save()
      scaleAround(ctx, routeCenter, scale)
      drawRoute(ctx, travel)
      ctx.restore()

      ctx.save()
      scaleAround(ctx, statsBlock.center, scale)
      statsBlock.draw(ctx)
      ctx.restore()
      ctx.restore()
    },
  }
}
