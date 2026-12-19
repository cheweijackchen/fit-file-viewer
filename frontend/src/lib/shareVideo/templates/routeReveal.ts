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
  VideoFrameRenderer,
  VideoTemplate,
} from '../types'

const WIDTH = 1080
const HEIGHT = 1920
const FPS = 30

const INTRO_END_MS = 500
const POP_MS = 600
// Pop plus the hold after it stay fixed, so the slider only changes how long the marker travels.
const HOLD_MS = 2900
const DURATION = {
  minMs: 6000,
  maxMs: 30000,
  stepMs: 1000,
  defaultMs: 10000,
} as const

const MARGIN_X = 60
const ROUTE_TOP = 100
const ROUTE_TOP_WITH_TITLE = 190
const ROUTE_BOTTOM = 1100
const STATS_AREA_TOP = 1180
const STATS_AREA_HEIGHT = 640
const STAT_ROW_HEIGHT = 160
const VALUE_SIZE = 88
const UNIT_SIZE = 44
const LABEL_SIZE = 34
const LABEL_OFFSET = 52
const TITLE_SIZE = 52
const TITLE_BASELINE_Y = 130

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

interface Point {
  x: number;
  y: number;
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

function drawStat(ctx: VideoContext2D, options: ShareVideoOptions, item: StatItem, centerX: number, rowTop: number) {
  const baseline = rowTop + VALUE_SIZE
  ctx.save()
  ctx.fillStyle = options.textColor
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.font = `700 ${VALUE_SIZE}px ${options.fonts.numeric}`
  const valueWidth = ctx.measureText(item.value).width
  const unitText = item.unit ? ` ${item.unit}` : ''
  ctx.font = `700 ${UNIT_SIZE}px ${options.fonts.numeric}`
  const unitWidth = unitText ? ctx.measureText(unitText).width : 0
  const startX = centerX - ((valueWidth + unitWidth) / 2)
  ctx.font = `700 ${VALUE_SIZE}px ${options.fonts.numeric}`
  ctx.fillText(item.value, startX, baseline)
  if (unitText) {
    ctx.font = `700 ${UNIT_SIZE}px ${options.fonts.numeric}`
    ctx.fillText(unitText, startX + valueWidth, baseline)
  }
  ctx.globalAlpha = 0.85
  ctx.textAlign = 'center'
  ctx.font = `500 ${LABEL_SIZE}px ${options.fonts.text}`
  ctx.fillText(item.label, centerX, baseline + LABEL_OFFSET)
  ctx.restore()
}

/**
 * Strava-style route card. The marker moves at LINEAR speed over distance (uniform speed, as
 * requested), so equal path lengths take equal time regardless of how dense the GPS samples are.
 */
function createRenderer(data: ShareRenderData, options: ShareVideoOptions): VideoFrameRenderer {
  const durationMs = Math.min(DURATION.maxMs, Math.max(DURATION.minMs, options.durationMs))
  const popEndMs = durationMs - HOLD_MS
  const travelEndMs = popEndMs - POP_MS
  const frame = {
    width: WIDTH,
    height: HEIGHT 
  }
  const hasTitle = options.title !== null && options.title !== ''
  const routeBox = {
    x: MARGIN_X,
    y: hasTitle ? ROUTE_TOP_WITH_TITLE : ROUTE_TOP,
    width: WIDTH - (MARGIN_X * 2),
    height: ROUTE_BOTTOM - (hasTitle ? ROUTE_TOP_WITH_TITLE : ROUTE_TOP),
  }
  const points = projectTrack(data.trackPoints, routeBox, ROUTE_PADDING)
  const path = createPathProgress(points)
  const routeCenter: Point = {
    x: routeBox.x + (routeBox.width / 2),
    y: routeBox.y + (routeBox.height / 2) 
  }

  const items = buildShareStatItems(data.stats, options.labels)
  const statItems = options.statKeys
    .map(key => items[STAT_ITEM_KEYS[key]])
    .filter((item): item is StatItem => item !== null)
  const statsHeight = statItems.length * STAT_ROW_HEIGHT
  const statsTop = STATS_AREA_TOP + Math.max(0, (STATS_AREA_HEIGHT - statsHeight) / 2)
  const statsCenter: Point = {
    x: WIDTH / 2,
    y: statsTop + (statsHeight / 2) 
  }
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

  function drawStats(ctx: VideoContext2D) {
    statItems.forEach((item, i) => {
      drawStat(ctx, options, item, WIDTH / 2, statsTop + (i * STAT_ROW_HEIGHT))
    })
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
    ctx.fillText(options.title, WIDTH / 2, TITLE_BASELINE_Y, WIDTH - (MARGIN_X * 2))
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
      scaleAround(ctx, statsCenter, scale)
      drawStats(ctx)
      ctx.restore()
      ctx.restore()
    },
  }
}

export const routeRevealTemplate: VideoTemplate = {
  id: 'routeReveal',
  size: frameSize(),
  fps: FPS,
  duration: DURATION,
  requirements: ['track'],
  createRenderer,
}

function frameSize() {
  return {
    width: WIDTH,
    height: HEIGHT 
  }
}
