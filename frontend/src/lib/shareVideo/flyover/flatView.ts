import { MAP_VERTICAL_FOV_RAD } from './constants'
import { SATELLITE_TILES } from '../../mapTiles'

const TILE_SIZE = 256
/** Ground resolution (m/px) of one 256 px tile at zoom 0 on the equator. */
const METERS_PER_PIXEL_Z0 = 156_543.03392
const MAX_TILE_ZOOM = 18

/** Top-down, north-up view of the route: `zoom` is fractional, 1 view pixel = 1 world pixel at that zoom. */
export interface FlatView {
  zoom: number;
  /** World pixel (at `zoom`) shown at the view's top-left corner. */
  originX: number;
  originY: number;
  width: number;
  height: number;
}

export interface TileRef {
  x: number;
  y: number;
  z: number;
  /** Top-left corner and size in view pixels. */
  left: number;
  top: number;
  size: number;
}

function worldPixel(lng: number, lat: number, zoom: number): { x: number; y: number; } {
  const scale = TILE_SIZE * (2 ** zoom)
  const sin = Math.sin((lat * Math.PI) / 180)
  return {
    x: ((lng + 180) / 360) * scale,
    y: (0.5 - (Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI))) * scale,
  }
}

/**
 * The view of the flyover's final top-down shot: centered on the route, the camera `flatDistanceM` above the
 * ground, so the view is `2 * distance * tan(fov / 2)` meters tall.
 */
export function computeFlatView(centerLat: number, centerLng: number, flatDistanceM: number, width: number, height: number): FlatView {
  const groundHeightM = 2 * flatDistanceM * Math.tan(MAP_VERTICAL_FOV_RAD / 2)
  const metersPerPixel = groundHeightM / height
  const zoom = Math.log2((METERS_PER_PIXEL_Z0 * Math.cos((centerLat * Math.PI) / 180)) / metersPerPixel)
  const center = worldPixel(centerLng, centerLat, zoom)
  return {
    zoom,
    originX: center.x - (width / 2),
    originY: center.y - (height / 2),
    width,
    height,
  }
}

export function lngLatToViewPixel(view: FlatView, lng: number, lat: number): { x: number; y: number; } {
  const p = worldPixel(lng, lat, view.zoom)
  return {
    x: p.x - view.originX,
    y: p.y - view.originY 
  }
}

/** Satellite tiles (at the nearest integer zoom, scaled to the view) covering the view. */
export function tilesForView(view: FlatView): TileRef[] {
  const z = Math.min(MAX_TILE_ZOOM, Math.max(0, Math.round(view.zoom)))
  const size = TILE_SIZE * (2 ** (view.zoom - z))
  const count = 2 ** z
  const tiles: TileRef[] = []
  for (let ty = Math.floor(view.originY / size); ty * size < view.originY + view.height; ty++) {
    for (let tx = Math.floor(view.originX / size); tx * size < view.originX + view.width; tx++) {
      if (ty < 0 || ty >= count) {
        continue
      }
      tiles.push({
        x: ((tx % count) + count) % count,
        y: ty,
        z,
        left: (tx * size) - view.originX,
        top: (ty * size) - view.originY,
        size,
      })
    }
  }
  return tiles
}

export function satelliteTileUrl(tile: Pick<TileRef, 'x' | 'y' | 'z'>): string {
  return SATELLITE_TILES.replace('{z}', String(tile.z)).replace('{y}', String(tile.y)).replace('{x}', String(tile.x))
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Tile failed to load: ${url}`))
    image.src = url
  })
}

/**
 * Draws the satellite tiles of the view onto a new canvas (Canvas 2D, no WebGL context). Tiles that fail are
 * left empty; if none loads at all, the promise rejects so the caller can keep its fallback.
 */
export async function loadSatelliteBackdrop(view: FlatView): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas')
  canvas.width = view.width
  canvas.height = view.height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D context is not available')
  }
  const tiles = tilesForView(view)
  const results = await Promise.allSettled(tiles.map(tile => loadImage(satelliteTileUrl(tile))))
  let loaded = 0
  results.forEach((result, i) => {
    if (result.status === 'fulfilled') {
      loaded++
      const { left, top, size } = tiles[i]
      // Neighbouring tiles overlap by a fraction of a pixel to hide seams from rounding.
      ctx.drawImage(result.value, left, top, size + 0.5, size + 0.5)
    }
  })
  if (loaded === 0) {
    throw new Error('No satellite tile could be loaded for the thumbnail')
  }
  return canvas
}
