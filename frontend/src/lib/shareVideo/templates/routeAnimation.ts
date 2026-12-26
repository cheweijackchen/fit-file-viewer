import { projectTrack } from '../../shareImage/projection'
import { buildShareStatItems, type StatItem } from '../../shareImage/statItems'
import type { ShareRenderData } from '../../shareImage/types'
import { createActivitySeries } from '../activitySeries'
import { drawVideoBackground } from '../background'
import { createLiveStats, type StatLayer, type StatReservation } from '../liveStats'
import { createPathProgress } from '../pathProgress'
import { easeOutCubic, phaseProgress, popScale } from '../timeline'
import type {
  ShareStatKey,
  ShareVideoOptions,
  VideoTrackPosition,
  VideoContext2D,
  VideoDurationRange,
  VideoFrameRenderer,
} from '../types'
import { padPaceText, padSpeedText } from '../videoStatFormat'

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
// Tallest a stats block gets; the route area shrinks to make room for it.
export const STATS_AREA_HEIGHT = 780
/** Ink-to-ink gap between neighbouring stat groups. Never shrinks, so the groups stay readable as groups. */
export const STAT_GROUP_GAP = 72
const TITLE_SIZE = 52
// Ink extents of the title relative to its baseline (cap height / descender of the text font).
const TITLE_ASCENT = Math.round(TITLE_SIZE * 0.74)
const TITLE_DESCENT = Math.round(TITLE_SIZE * 0.22)
const TITLE_ROUTE_GAP = 80
const ROUTE_STATS_GAP = 100
// Content (including the pop's peak) never gets closer than this to the top / bottom edge.
export const MIN_VERTICAL_MARGIN = 150
const ROUTE_SHRINK_STEP = 8

const TRAVELLED_LINE_WIDTH = 18
const BASE_LINE_WIDTH = TRAVELLED_LINE_WIDTH * 3
const START_DOT_RADIUS = 16
// The marker's coloured ring matches the travelled route's stroke.
const MARKER_RING_WIDTH = TRAVELLED_LINE_WIDTH
// The ring's centre line sits on the base stroke's edge, so the marker still covers its width.
const MARKER_RADIUS = BASE_LINE_WIDTH / 2
export const MARKER_OUTER_RADIUS = MARKER_RADIUS + (MARKER_RING_WIDTH / 2)
const MARKER_GLOW_BLUR = 36
// Room for the marker and its glow at the route's edge, so nothing is cut off while popping.
const ROUTE_PADDING = Math.ceil(MARKER_OUTER_RADIUS + (MARKER_GLOW_BLUR / 2))
const IMAGE_BASE_ALPHA = 0.5
const INTRO_START_SCALE = 0.94
export const POP_PEAK = 1.12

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
  /** Final (static) value of the stat. */
  item: StatItem;
  /** Widest strings the stat shows over the video, to lock its layout. Absent = `item` only. */
  reserve?: StatReservation;
}

/**
 * What a template draws below the route; it pops (scales) together with the route.
 * `height` is the block's real ink height; `draw` receives the y of the block's ink top and, per stat,
 * the text layers to show (absent = every stat's final item) and `layoutBlend` (0..1): how far the
 * reserved widths have shrunk to the final values' real widths (1 = exactly the static layout).
 */
export interface StatsBlock {
  height: number;
  draw: (ctx: VideoContext2D, top: number, layers?: StatLayer[][], layoutBlend?: number) => void;
}

export type StatsBlockFactory = (stats: KeyedStatItem[], options: ShareVideoOptions) => StatsBlock

/**
 * Stacks `count` stat groups, each `groupHeight` of ink, STAT_GROUP_GAP apart. When they exceed
 * STATS_AREA_HEIGHT every group (not the gap) is scaled down by `scale`.
 */
export function fitStatGroups(count: number, groupHeight: number) {
  if (count === 0) {
    return {
      scale: 1,
      pitch: 0,
      height: 0,
    }
  }
  const gaps = (count - 1) * STAT_GROUP_GAP
  const scale = Math.min(1, (STATS_AREA_HEIGHT - gaps) / (count * groupHeight))
  return {
    scale,
    pitch: (groupHeight * scale) + STAT_GROUP_GAP,
    height: (count * groupHeight * scale) + gaps,
  }
}

export interface RouteAnimationConfig {
  /** Absent = no stats at all (no block, no live stats). */
  createStatsBlock?: StatsBlockFactory;
  /** false = never draws the title, even if `options.title` is set. Default true. */
  showTitle?: boolean;
  /**
   * Where the group sits vertically. 'top' / 'bottom' put the group's ink at the pop's peak exactly
   * MIN_VERTICAL_MARGIN from that edge. Absent or 'center' = centred in the frame.
   */
  verticalAnchor?: VideoTrackPosition;
  /** Largest route area (x / width / height are used; the y is decided by the vertical layout). */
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

/** Video-only: pace minutes / speed integers are zero-padded (the live values are formatted alike). */
function padVideoItem(key: ShareStatKey, item: StatItem): StatItem {
  if (key === 'pace') {
    return {
      ...item,
      value: padPaceText(item.value) 
    }
  }
  return key === 'speed' ? {
    ...item,
    value: padSpeedText(item.value) 
  } : item
}

export function resolveKeyedStats(data: ShareRenderData, options: ShareVideoOptions): KeyedStatItem[] {
  const items = buildShareStatItems(data.stats, options.labels)
  return options.statKeys.flatMap((key) => {
    const item = items[STAT_ITEM_KEYS[key]]
    return item === null ? [] : [{
      key,
      item: padVideoItem(key, item),
    }]
  })
}


export interface RouteLayout {
  /** Route points already translated into their final position. */
  points: Point[];
  routeCenter: Point;
  statsTop: number;
  statsCenter: Point;
  titleBaselineY: number;
  /** Ink extents of the whole group at rest (title top .. stats bottom). */
  top: number;
  bottom: number;
  /** Same extents at the pop's peak. */
  peakTop: number;
  peakBottom: number;
}

function inkBounds(points: Point[]) {
  const ys = points.map(p => p.y)
  const xs = points.map(p => p.x)
  return {
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
  }
}

/** The group stacked and centred vertically (see planRouteLayout for the anchoring). */
function buildLayout(
  data: ShareRenderData,
  routeBox: RouteBox,
  routeMaxHeight: number,
  hasTitle: boolean,
  statsHeight: number,
): RouteLayout {
  const raw = projectTrack(data.trackPoints, {
    ...routeBox,
    y: 0,
    height: routeMaxHeight 
  }, ROUTE_PADDING)
  // The drawn ink reaches the marker's outer radius beyond the track points (the base stroke is narrower).
  const b = raw.length > 0 ? inkBounds(raw) : {
    minY: 0,
    maxY: 0,
    minX: 0,
    maxX: 0 
  }
  const inkTop = b.minY - MARKER_OUTER_RADIUS
  const inkHeight = (b.maxY - b.minY) + (MARKER_OUTER_RADIUS * 2)
  const titleHeight = hasTitle ? TITLE_ASCENT + TITLE_DESCENT : 0
  const titleBlock = hasTitle ? titleHeight + TITLE_ROUTE_GAP : 0
  const statsBlock = statsHeight > 0 ? ROUTE_STATS_GAP + statsHeight : 0
  const total = titleBlock + inkHeight + statsBlock
  const groupTop = (ROUTE_VIDEO_HEIGHT - total) / 2
  const routeInkTop = groupTop + titleBlock
  const dy = routeInkTop - inkTop
  const points = raw.map(p => ({
    x: p.x,
    y: p.y + dy 
  }))
  const routeCenter: Point = {
    x: routeBox.x + (routeBox.width / 2),
    y: routeInkTop + (inkHeight / 2) 
  }
  const statsTop = routeInkTop + inkHeight + ROUTE_STATS_GAP
  const statsCenter: Point = {
    x: ROUTE_VIDEO_WIDTH / 2,
    y: statsTop + (statsHeight / 2) 
  }
  const titleBaselineY = groupTop + TITLE_ASCENT
  const bottom = statsHeight > 0 ? statsTop + statsHeight : routeInkTop + inkHeight
  const top = hasTitle ? groupTop : routeInkTop
  const grow = (y: number, c: number) => c + ((y - c) * POP_PEAK)
  const peakTop = Math.min(
    top,
    grow(routeInkTop, routeCenter.y),
    statsHeight > 0 ? grow(statsTop, statsCenter.y) : Infinity,
  )
  const peakBottom = Math.max(
    bottom,
    grow(routeInkTop + inkHeight, routeCenter.y),
    statsHeight > 0 ? grow(statsTop + statsHeight, statsCenter.y) : -Infinity,
  )
  return {
    points,
    routeCenter,
    statsTop,
    statsCenter,
    titleBaselineY,
    top,
    bottom,
    peakTop,
    peakBottom 
  }
}

function shiftLayout(layout: RouteLayout, dy: number): RouteLayout {
  return {
    points: layout.points.map(p => ({
      x: p.x,
      y: p.y + dy,
    })),
    routeCenter: {
      x: layout.routeCenter.x,
      y: layout.routeCenter.y + dy,
    },
    statsTop: layout.statsTop + dy,
    statsCenter: {
      x: layout.statsCenter.x,
      y: layout.statsCenter.y + dy,
    },
    titleBaselineY: layout.titleBaselineY + dy,
    top: layout.top + dy,
    bottom: layout.bottom + dy,
    peakTop: layout.peakTop + dy,
    peakBottom: layout.peakBottom + dy,
  }
}

/**
 * Stacks title → route → stats as one group, centred vertically. If the group would get closer than
 * MIN_VERTICAL_MARGIN to an edge (even at the pop's peak) the route area shrinks first. The fit does not
 * depend on where the group sits, so it is decided on the centred layout; a 'top' / 'bottom' anchor then
 * translates the result once (no re-check afterwards: it can only move into space the centred one has).
 * The edges used are the marker's outer radius at the pop's peak: the marker rests on the route's end then,
 * so it is the conservative bound (the same convention as the other templates).
 */
export function planRouteLayout(
  data: ShareRenderData,
  options: ShareVideoOptions,
  config: RouteAnimationConfig,
  statsHeight: number,
): RouteLayout {
  const hasTitle = config.showTitle !== false && options.title !== null && options.title !== ''
  const anchor = config.verticalAnchor ?? 'center'
  const routeBox = (config.routeBox ?? defaultRouteBox)(hasTitle)
  const minHeight = ROUTE_PADDING * 2
  let height = routeBox.height
  let layout = buildLayout(data, routeBox, height, hasTitle, statsHeight)
  while (
    height > minHeight
    && (layout.peakTop < MIN_VERTICAL_MARGIN || layout.peakBottom > ROUTE_VIDEO_HEIGHT - MIN_VERTICAL_MARGIN)
  ) {
    height -= ROUTE_SHRINK_STEP
    layout = buildLayout(data, routeBox, height, hasTitle, statsHeight)
  }
  if (anchor === 'center') {
    return layout
  }
  const toTop = MIN_VERTICAL_MARGIN - layout.peakTop
  const toBottom = (ROUTE_VIDEO_HEIGHT - MIN_VERTICAL_MARGIN) - layout.peakBottom
  // Even the smallest route overflows both edges: stay centred rather than push one side further out.
  if (toTop > 0 && toBottom < 0) {
    return layout
  }
  return shiftLayout(layout, anchor === 'top' ? toTop : toBottom)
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
  const { createStatsBlock } = config
  const keyedStats = createStatsBlock ? resolveKeyedStats(data, options) : []
  // Only stats need the activity series; a route-only template skips both it and the live stats.
  const series = createStatsBlock && data.timeline && data.timeline.length === data.trackPoints.length
    ? createActivitySeries(data.timeline, {
      distanceKm: data.stats.distanceKm,
      durationSec: data.stats.durationSec,
      ascentM: data.stats.ascentM ?? 0,
      maxElevationM: data.stats.maxElevationM,
    })
    : null
  const liveStats = createStatsBlock ? createLiveStats(keyedStats, options.labels, series) : null
  const statsBlock = createStatsBlock && liveStats
    ? createStatsBlock(
      keyedStats.map((stat, i) => ({
        ...stat,
        reserve: liveStats.reservations[i] 
      })),
      options,
    )
    : null
  const layout = planRouteLayout(data, options, config, statsBlock?.height ?? 0)
  const showTitle = config.showTitle !== false
  const { points, routeCenter, statsCenter, statsTop, titleBaselineY } = layout
  const path = createPathProgress(points)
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
    if (!showTitle || !options.title) {
      return
    }
    ctx.save()
    ctx.fillStyle = options.textColor
    ctx.font = `700 ${TITLE_SIZE}px ${options.fonts.text}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(options.title, ROUTE_VIDEO_WIDTH / 2, titleBaselineY, ROUTE_VIDEO_WIDTH - (ROUTE_MARGIN_X * 2))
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

      if (statsBlock) {
        ctx.save()
        scaleAround(ctx, statsCenter, scale)
        statsBlock.draw(ctx, statsTop, series && liveStats
          ? liveStats.frameAt({
            started: t >= INTRO_END_MS,
            finished: t >= travelEndMs,
            segment: path.segmentAt(travel),
            swap: phaseProgress(t, travelEndMs, popEndMs),
          })
          : undefined, phaseProgress(t, travelEndMs, popEndMs))
        ctx.restore()
      }
      ctx.restore()
    },
  }
}
