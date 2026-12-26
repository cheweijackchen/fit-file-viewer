import type { FlyoverRoute } from './route'
import type { FlyoverMarkerStyle, VideoContext2D } from '../types'

const MARKER_RADIUS = 22
const MARKER_RING_WIDTH = 8
/** Screen distance (px) under which two projected points give no usable direction. */
const MIN_HEADING_PX = 0.5
/** How many times the sampling step doubles before giving up on the projection. */
const HEADING_WIDENINGS = 6

/** Arrow outline pointing up, in marker radii: tip, right wing, tail notch, left wing. */
const ARROW_OUTLINE = [[0, -1.5], [1.1, 1.1], [0, 0.55], [-1.1, 1.1]] as const

interface HeadingParams {
  route: Pick<FlyoverRoute, 'totalM' | 'pointAt' | 'headingAt'>;
  project: (lng: number, lat: number) => { x: number; y: number; };
  distanceM: number;
  /** Route distance sampled on each side of the marker. */
  stepM: number;
  cameraBearingDeg: number;
}

/**
 * Direction of travel on screen (radians, 0 = up, clockwise), from the projected route around the marker so that
 * any camera angle and the terrain are accounted for. Falls back to route heading minus camera bearing when the
 * points project onto each other (e.g. a route with no length).
 */
export function screenHeading({ route, project, distanceM, stepM, cameraBearingDeg }: HeadingParams): number {
  let step = Math.max(stepM, 1)
  for (let i = 0; i < HEADING_WIDENINGS; i++) {
    const behind = route.pointAt(Math.max(0, distanceM - step))
    const ahead = route.pointAt(Math.min(route.totalM, distanceM + step))
    const from = project(behind.lng, behind.lat)
    const to = project(ahead.lng, ahead.lat)
    const dx = to.x - from.x
    const dy = to.y - from.y
    if (Math.hypot(dx, dy) >= MIN_HEADING_PX) {
      return Math.atan2(dx, -dy)
    }
    step *= 2
  }
  const fallback = ((route.headingAt(distanceM) - cameraBearingDeg) * Math.PI) / 180
  return Number.isFinite(fallback) ? fallback : 0
}

interface MarkerParams {
  x: number;
  y: number;
  style: FlyoverMarkerStyle;
  scale: number;
  /** Only used by the arrow. */
  headingRad: number;
  fill: string;
  /** Outline color; absent = the context's current stroke style. */
  ring?: string;
}

/** The moving point of the flyover: a ringed dot, or an arrow pointing along `headingRad`. */
export function drawMarkerShape(ctx: VideoContext2D, { x, y, style, scale, headingRad, fill, ring }: MarkerParams): void {
  const radius = MARKER_RADIUS * scale
  ctx.beginPath()
  if (style === 'arrow') {
    const sin = Math.sin(headingRad)
    const cos = Math.cos(headingRad)
    ARROW_OUTLINE.forEach(([across, along], i) => {
      const px = x + (((across * cos) - (along * sin)) * radius)
      const py = y + (((across * sin) + (along * cos)) * radius)
      if (i === 0) {
        ctx.moveTo(px, py)
      } else {
        ctx.lineTo(px, py)
      }
    })
    ctx.closePath()
    ctx.lineJoin = 'round'
  } else {
    ctx.arc(x, y, radius, 0, Math.PI * 2)
  }
  ctx.fillStyle = fill
  ctx.fill()
  ctx.lineWidth = MARKER_RING_WIDTH * scale
  if (ring !== undefined) {
    ctx.strokeStyle = ring
  }
  ctx.stroke()
}
