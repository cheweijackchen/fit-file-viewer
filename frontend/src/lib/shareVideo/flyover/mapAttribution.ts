import { applyTextShadow } from './flyoverOverlayKit'
import { overlayShadeColor, overlayTextColor, setFont } from './flyoverStatsText'
import type { FlyoverBaseMap, ShareVideoOptions, VideoContext2D } from '../types'
import { frameUnit } from '../videoSize'

/**
 * Credits burned into every frame that shows a map. The wording follows each provider:
 * - Esri: "Powered by Esri" and the copyright text of the World_Imagery service
 *   (https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer?f=json).
 * - OpenFreeMap: https://openfreemap.org/ (video use), OpenStreetMap: https://www.openstreetmap.org/copyright
 * - Terrain Tiles: https://github.com/tilezen/joerd/blob/master/docs/attribution.md
 */
const IMAGERY_CREDITS: Record<FlyoverBaseMap, string> = {
  satellite: 'Powered by Esri · Esri, Vantor, Earthstar Geographics, GIS User Community',
  standard: '© OpenStreetMap contributors · © OpenMapTiles · OpenFreeMap',
}
const TERRAIN_CREDIT = 'Terrain: Mapzen, USGS'

/** Names drawn over imagery come from OpenStreetMap; the standard map's own credit already covers it. */
const NAMES_CREDIT = 'Names: © OpenStreetMap, OpenMapTiles, OpenFreeMap'

/** `hasTerrain`: elevation data is used (3D terrain or contour lines). */
export function mapAttributionLines(baseMap: FlyoverBaseMap, hasTerrain: boolean, hasNames = false): string[] {
  // Two lines at most: that is what the reserved height holds.
  const extra = [hasTerrain && TERRAIN_CREDIT, hasNames && baseMap === 'satellite' && NAMES_CREDIT].filter(Boolean)
  return extra.length ? [IMAGERY_CREDITS[baseMap], extra.join(' · ')] : [IMAGERY_CREDITS[baseMap]]
}

/** Lengths are for a frame with a 1080 short side and scale with it. */
const DESIGN_WIDTH = 1080
const FONT_SIZE = 21
const LINE_HEIGHT = 24
const BOTTOM = 4
const SIDE = 24
const ALPHA = 0.9
/** Backdrop behind the credits on the standard map, whose light colors would swallow white text. */
const BACKDROP_ALPHA = 0.62
const BACKDROP_PAD = 10

/** Height kept clear of other overlays at the bottom of a frame with a 1080 short side. */
export const MAP_ATTRIBUTION_RESERVE = 56

/** Where the credit lines go in a frame of `size`: the very bottom, centered. */
export function planMapAttribution(size: { width: number; height: number; }, lineCount: number) {
  const unit = frameUnit(size, DESIGN_WIDTH)
  const bottom = size.height - (BOTTOM * unit)
  return {
    fontSize: FONT_SIZE * unit,
    maxWidth: size.width - (2 * SIDE * unit),
    x: size.width / 2,
    top: bottom - (lineCount * LINE_HEIGHT * unit),
    lines: Array.from({ length: lineCount }, (_, i) => ({ middle: bottom - ((lineCount - i - 0.5) * LINE_HEIGHT * unit) })),
  }
}

export function drawMapAttribution(
  ctx: VideoContext2D,
  baseMap: FlyoverBaseMap,
  hasTerrain: boolean,
  options: ShareVideoOptions,
  size: { width: number; height: number; },
  hasNames = false,
) {
  const lines = mapAttributionLines(baseMap, hasTerrain, hasNames)
  const plan = planMapAttribution(size, lines.length)
  ctx.save()
  if (baseMap === 'standard') {
    setFont(ctx, 500, plan.fontSize, options.fonts.text)
    const width = Math.min(plan.maxWidth, Math.max(...lines.map(line => ctx.measureText(line).width))) + (2 * BACKDROP_PAD * frameUnit(size, DESIGN_WIDTH))
    ctx.fillStyle = overlayShadeColor(options, BACKDROP_ALPHA)
    ctx.fillRect(plan.x - (width / 2), plan.top, width, size.height - plan.top)
  }
  applyTextShadow(ctx, options, size.width)
  setFont(ctx, 500, plan.fontSize, options.fonts.text)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.globalAlpha = ALPHA
  ctx.fillStyle = overlayTextColor(options)
  lines.forEach((line, i) => ctx.fillText(line, plan.x, plan.lines[i].middle, plan.maxWidth))
  ctx.restore()
}
