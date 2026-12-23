import { FLYOVER_DEM_MARGIN_M, FLYOVER_DEM_MAX_TILES, FLYOVER_DEM_MAX_ZOOM } from './constants'
import { TERRAIN_EXAGGERATION, TERRARIUM_TILES } from '../../mapTiles'

const TILE_SIZE = 256
const METERS_PER_DEG_LAT = (Math.PI / 180) * 6_371_008.8

/** Elevation in meters as the map draws it (terrain exaggeration included); null where there is no data. */
export type ElevationSampler = (lng: number, lat: number) => number | null

export interface GeoBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface TileRange {
  zoom: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Terrarium encoding: meters = R * 256 + G + B / 256 - 32768. */
export function decodeTerrarium(r: number, g: number, b: number): number {
  return (r * 256) + g + (b / 256) - 32768
}

function tileCoordinate(lng: number, lat: number, zoom: number): { x: number; y: number; } {
  const n = 2 ** zoom
  const sin = Math.sin((lat * Math.PI) / 180)
  return {
    x: ((lng + 180) / 360) * n,
    y: (0.5 - (Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI))) * n,
  }
}

/** Bounds of the track plus `marginM` on every side. */
export function boundsAround(points: readonly { lat: number; lng: number; }[], marginM: number): GeoBounds {
  const lats = points.map(p => p.lat)
  const lngs = points.map(p => p.lng)
  const south = Math.min(...lats)
  const north = Math.max(...lats)
  const midLat = (south + north) / 2
  const marginLat = marginM / METERS_PER_DEG_LAT
  const marginLng = marginM / (METERS_PER_DEG_LAT * Math.max(0.01, Math.cos((midLat * Math.PI) / 180)))
  return {
    west: Math.min(...lngs) - marginLng,
    east: Math.max(...lngs) + marginLng,
    south: Math.max(-85, south - marginLat),
    north: Math.min(85, north + marginLat),
  }
}

export function tileRangeFor(bounds: GeoBounds, zoom: number): TileRange {
  const a = tileCoordinate(bounds.west, bounds.north, zoom)
  const b = tileCoordinate(bounds.east, bounds.south, zoom)
  const last = (2 ** zoom) - 1
  return {
    zoom,
    x0: Math.max(0, Math.floor(a.x)),
    x1: Math.min(last, Math.floor(b.x)),
    y0: Math.max(0, Math.floor(a.y)),
    y1: Math.min(last, Math.floor(b.y)),
  }
}

/** The finest zoom (up to the maximum) whose tiles still fit the tile budget. */
export function chooseDemZoom(bounds: GeoBounds, maxZoom = FLYOVER_DEM_MAX_ZOOM, maxTiles = FLYOVER_DEM_MAX_TILES): TileRange {
  for (let zoom = maxZoom; zoom > 0; zoom--) {
    const range = tileRangeFor(bounds, zoom)
    if ((range.x1 - range.x0 + 1) * (range.y1 - range.y0 + 1) <= maxTiles) {
      return range
    }
  }
  return tileRangeFor(bounds, 0)
}

export function demTileKey(x: number, y: number): string {
  return `${x}/${y}`
}

/** Bilinear sampler over decoded tiles (meters, row-major 256 x 256 each, keyed by `demTileKey`). */
export function createElevationSampler(
  tiles: ReadonlyMap<string, Float32Array>,
  zoom: number,
  exaggeration = TERRAIN_EXAGGERATION,
): ElevationSampler {
  function pixel(gx: number, gy: number): number | null {
    const tile = tiles.get(demTileKey(Math.floor(gx / TILE_SIZE), Math.floor(gy / TILE_SIZE)))
    if (!tile) {
      return null
    }
    const col = gx - (Math.floor(gx / TILE_SIZE) * TILE_SIZE)
    const row = gy - (Math.floor(gy / TILE_SIZE) * TILE_SIZE)
    return tile[(row * TILE_SIZE) + col]
  }

  return (lng, lat) => {
    const c = tileCoordinate(lng, lat, zoom)
    // Pixel centers sit half a pixel inside the tile corner.
    const px = (c.x * TILE_SIZE) - 0.5
    const py = (c.y * TILE_SIZE) - 0.5
    const x0 = Math.floor(px)
    const y0 = Math.floor(py)
    const fx = px - x0
    const fy = py - y0
    const v00 = pixel(x0, y0)
    const v10 = pixel(x0 + 1, y0)
    const v01 = pixel(x0, y0 + 1)
    const v11 = pixel(x0 + 1, y0 + 1)
    if (v00 === null || v10 === null || v01 === null || v11 === null) {
      return null
    }
    const top = v00 + ((v10 - v00) * fx)
    const bottom = v01 + ((v11 - v01) * fx)
    return (top + ((bottom - top) * fy)) * exaggeration
  }
}

export interface LoadedElevation {
  sampler: ElevationSampler;
  zoom: number;
  tileCount: number;
}

function tileUrl(zoom: number, x: number, y: number): string {
  return TERRARIUM_TILES.replace('{z}', String(zoom)).replace('{x}', String(x)).replace('{y}', String(y))
}

async function loadTile(zoom: number, x: number, y: number): Promise<Float32Array> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    // The tile host allows cross-origin reads, which `getImageData` needs.
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Elevation tile ${zoom}/${x}/${y} failed to load`))
    img.src = tileUrl(zoom, x, y)
  })
  const canvas = document.createElement('canvas')
  canvas.width = TILE_SIZE
  canvas.height = TILE_SIZE
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) {
    throw new Error('Canvas 2D context is not available')
  }
  ctx.drawImage(image, 0, 0, TILE_SIZE, TILE_SIZE)
  const { data } = ctx.getImageData(0, 0, TILE_SIZE, TILE_SIZE)
  const meters = new Float32Array(TILE_SIZE * TILE_SIZE)
  for (let i = 0; i < meters.length; i++) {
    meters[i] = decodeTerrarium(data[i * 4], data[(i * 4) + 1], data[(i * 4) + 2])
  }
  return meters
}

/**
 * Fetches the terrain around the track (the same Terrarium tiles the map uses) and returns a sampler.
 * All-or-nothing: a missing tile would make the camera depend on where the data happens to be, so any failure rejects.
 */
export async function loadElevationSampler(
  points: readonly { lat: number; lng: number; }[],
  exaggeration = TERRAIN_EXAGGERATION,
): Promise<LoadedElevation> {
  const range = chooseDemZoom(boundsAround(points, FLYOVER_DEM_MARGIN_M))
  const jobs: Promise<[string, Float32Array]>[] = []
  for (let y = range.y0; y <= range.y1; y++) {
    for (let x = range.x0; x <= range.x1; x++) {
      jobs.push(loadTile(range.zoom, x, y).then(tile => [demTileKey(x, y), tile]))
    }
  }
  const tiles = new Map(await Promise.all(jobs))
  return {
    sampler: createElevationSampler(tiles, range.zoom, exaggeration),
    zoom: range.zoom,
    tileCount: tiles.size,
  }
}
