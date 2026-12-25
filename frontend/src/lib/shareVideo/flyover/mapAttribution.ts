import { applyTextShadow } from './flyoverOverlayKit'
import { overlayShadeColor, overlayTextColor, setFont } from './flyoverStatsText'
import type { FlyoverBaseMap, ShareVideoOptions, VideoContext2D } from '../types'
import { frameUnit } from '../videoSize'

/**
 * Credits burned into every frame that shows a map: one line of short names, only for the data the video uses.
 * Shortened from each provider's wording:
 * - Esri: the copyright text of the World_Imagery service
 *   (https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer?f=json).
 * - OpenFreeMap: https://openfreemap.org/ (its own name is optional, the other two are not),
 *   OpenStreetMap: https://osmfoundation.org/wiki/Licence/Attribution_Guidelines
 * - Terrain Tiles: https://github.com/tilezen/joerd/blob/master/docs/attribution.md
 */
const OSM_CREDIT = '© OpenStreetMap · © OpenMapTiles'
const IMAGERY_CREDITS: Record<FlyoverBaseMap, string> = {
  satellite: 'Esri, Vantor, Earthstar Geographics',
  standard: OSM_CREDIT,
}
const TERRAIN_CREDIT = 'Mapzen, USGS'

/**
 * `hasTerrain`: elevation data is used (3D terrain or contour lines). `hasNames`: names from OpenStreetMap are drawn,
 * which the standard map's own credit already covers.
 */
export function mapAttributionText(baseMap: FlyoverBaseMap, hasTerrain: boolean, hasNames = false): string {
  return [
    IMAGERY_CREDITS[baseMap],
    hasNames && baseMap === 'satellite' && OSM_CREDIT,
    hasTerrain && TERRAIN_CREDIT,
  ].filter(Boolean).join(' · ')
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
export const MAP_ATTRIBUTION_RESERVE = 32

/** Where the credit line goes in a frame of `size`: the very bottom, centered. */
export function planMapAttribution(size: { width: number; height: number; }) {
  const unit = frameUnit(size, DESIGN_WIDTH)
  const bottom = size.height - (BOTTOM * unit)
  return {
    fontSize: FONT_SIZE * unit,
    maxWidth: size.width - (2 * SIDE * unit),
    x: size.width / 2,
    top: bottom - (LINE_HEIGHT * unit),
    middle: bottom - (LINE_HEIGHT * unit / 2),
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
  const text = mapAttributionText(baseMap, hasTerrain, hasNames)
  const plan = planMapAttribution(size)
  ctx.save()
  if (baseMap === 'standard') {
    setFont(ctx, 500, plan.fontSize, options.fonts.text)
    const width = Math.min(plan.maxWidth, ctx.measureText(text).width) + (2 * BACKDROP_PAD * frameUnit(size, DESIGN_WIDTH))
    ctx.fillStyle = overlayShadeColor(options, BACKDROP_ALPHA)
    ctx.fillRect(plan.x - (width / 2), plan.top, width, size.height - plan.top)
  }
  applyTextShadow(ctx, options, size.width)
  setFont(ctx, 500, plan.fontSize, options.fonts.text)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.globalAlpha = ALPHA
  ctx.fillStyle = overlayTextColor(options)
  ctx.fillText(text, plan.x, plan.middle, plan.maxWidth)
  ctx.restore()
}
