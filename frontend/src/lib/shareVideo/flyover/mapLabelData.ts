import { VectorTile } from '@mapbox/vector-tile'
import Pbf from 'pbf'
import { Taiwan100MountainPeak } from '@/constants/peaks'
import { boundsAround, tileRangeFor, type TileRange } from './demSampler'
import { createLocalFrame, type LocalPoint, toLocal } from './geo'
import type { MapLabelLanguage } from '../types'

/**
 * Names shown around a route: Taiwan's 100 peaks (built in) plus peaks, settlements and lakes from the OpenStreetMap
 * vector tiles of OpenFreeMap (the same data the standard map draws).
 */
const TILEJSON_URL = 'https://tiles.openfreemap.org/planet'
const FETCH_TIMEOUT_MS = 10_000
const TILE_ZOOM = 12
const MIN_TILE_ZOOM = 8
const MAX_TILES = 48

/** How far from the route (meters) a peak / place may be to get a label. */
export const PEAK_RADIUS_M = 6000
export const PLACE_RADIUS_M = 3000
/** An OSM peak this close to a built-in one is the same summit... */
const SAME_PEAK_M = 400
/** ...and so is one with the same name a bit farther off (rounded coordinates). */
const SAME_NAME_PEAK_M = 2000
const MAX_CANDIDATES = 150
const DISTANCE_SAMPLES = 800

/** A named point as read from a tile. */
export interface OsmFeature {
  layer: 'mountain_peak' | 'place' | 'water_name';
  lng: number;
  lat: number;
  properties: Record<string, unknown>;
}

export interface MapLabel {
  /** 'contour' = the elevation figure of a contour line, written on the line. */
  kind: 'peak' | 'place' | 'contour';
  name: string;
  /** Meters; peaks only. */
  elevationM: number | null;
  lng: number;
  lat: number;
  /** Smaller wins when two labels would overlap. */
  priority: number;
}

type LngLat = { lng: number; lat: number; }

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

/** The feature's name in the interface language, falling back to whatever it has. */
export function labelName(properties: Record<string, unknown>, language: MapLabelLanguage): string | null {
  const keys = language === 'zh'
    ? ['name:zh-Hant', 'name:zh', 'name:nonlatin', 'name']
    : ['name:en', 'name_en', 'name:latin', 'name']
  for (const key of keys) {
    const name = text(properties[key])
    if (name) {
      return name
    }
  }
  return null
}

/** Lower tier = more important. */
const PLACE_TIERS: Record<string, number> = {
  city: 1,
  town: 1,
  village: 2,
  lake: 4,
  suburb: 5,
  hamlet: 5,
}
const BUILT_IN_PEAK_TIER = 0
const OSM_PEAK_TIER = 3
/** Spacing of the tiers in `priority`; larger than any label distance in meters. */
const TIER_STEP = 100_000

function distanceToRoute(route: readonly LngLat[]) {
  const frame = createLocalFrame(route[0].lat, route[0].lng)
  const step = Math.max(1, Math.floor(route.length / DISTANCE_SAMPLES))
  const samples: LocalPoint[] = route.filter((_, i) => i % step === 0 || i === route.length - 1)
    .map(p => toLocal(p.lat, p.lng, frame))
  return ({ lng, lat }: LngLat) => {
    const at = toLocal(lat, lng, frame)
    return samples.reduce((min, p) => Math.min(min, Math.hypot(p.x - at.x, p.y - at.y)), Infinity)
  }
}

function metersBetween(a: LngLat, b: LngLat): number {
  const p = toLocal(b.lat, b.lng, createLocalFrame(a.lat, a.lng))
  return Math.hypot(p.x, p.y)
}

/** Comparable spelling: no spaces or parentheses, 臺 = 台. */
function normalizedName(name: string): string {
  return name.replace(/[\s()（）]/g, '').replace(/臺/g, '台')
}

type BuiltInPeak = (typeof Taiwan100MountainPeak)[keyof typeof Taiwan100MountainPeak]

/** Whether an OSM point is the summit of one of the 100 peaks. */
function isSameSummit(feature: OsmFeature, { coordinate, name: builtInName }: BuiltInPeak): boolean {
  const name = text(feature.properties.name)
  const away = metersBetween(coordinate, feature)
  return away <= SAME_PEAK_M || (away <= SAME_NAME_PEAK_M && !!name && normalizedName(name) === normalizedName(builtInName))
}

const isPeakFeature = (f: OsmFeature) => f.layer === 'mountain_peak' && ['peak', 'volcano'].includes(String(f.properties.class))

/** The English name of one of the 100 peaks in loaded map names, which only have it from OSM; null when not there. */
export function englishPeakName(peakId: keyof typeof Taiwan100MountainPeak, features: readonly OsmFeature[]): string | null {
  const peak = Taiwan100MountainPeak[peakId]
  const match = features.find(f => isPeakFeature(f) && isSameSummit(f, peak))
  return match ? labelName(match.properties, 'en') : null
}

interface Params {
  route: readonly LngLat[];
  features: readonly OsmFeature[];
  language: MapLabelLanguage;
  peaks: boolean;
  places: boolean;
}

/** The labels near the route, most important first. */
export function buildMapLabels({ route, features, language, peaks, places }: Params): MapLabel[] {
  if (!route.length) {
    return []
  }
  const distance = distanceToRoute(route)
  const labels: MapLabel[] = []
  const add = (label: Omit<MapLabel, 'priority'>, tier: number) => {
    const away = distance(label)
    if (away <= (label.kind === 'peak' ? PEAK_RADIUS_M : PLACE_RADIUS_M)) {
      labels.push({
        ...label,
        priority: (tier * TIER_STEP) + away,
      })
    }
  }

  if (peaks) {
    const osmPeaks = features.filter(isPeakFeature)
    const used = new Set<OsmFeature>()
    const builtIn = Object.values(Taiwan100MountainPeak)
    for (const peak of builtIn) {
      const { lat, lng } = peak.coordinate
      const matches = osmPeaks.filter(f => isSameSummit(f, peak))
      const match = matches[0]
      // Every OSM point of this summit, so that none shows up a second time.
      matches.forEach(f => used.add(f))
      // The built-in names are Chinese only; OSM has the English one.
      const english = language === 'en' && match ? labelName(match.properties, 'en') : null
      add({
        kind: 'peak',
        name: english ?? peak.name,
        elevationM: peak.elevation,
        lat,
        lng,
      }, BUILT_IN_PEAK_TIER)
    }
    for (const f of osmPeaks) {
      const name = labelName(f.properties, language)
      if (name && !used.has(f)) {
        const ele = Number(f.properties.ele)
        add({
          kind: 'peak',
          name,
          elevationM: Number.isFinite(ele) && ele > 0 ? Math.round(ele) : null,
          lat: f.lat,
          lng: f.lng,
        }, OSM_PEAK_TIER)
      }
    }
  }

  if (places) {
    for (const f of features) {
      if (f.layer === 'mountain_peak') {
        continue
      }
      const tier = PLACE_TIERS[String(f.properties.class)]
      const name = labelName(f.properties, language)
      if (tier !== undefined && name) {
        add({
          kind: 'place',
          name,
          elevationM: null,
          lat: f.lat,
          lng: f.lng,
        }, tier)
      }
    }
  }

  // A lake or a settlement can be in the data more than once.
  const seen = new Set<string>()
  return labels
    .sort((a, b) => a.priority - b.priority)
    .filter((label) => {
      const key = `${label.kind}|${label.name}|${label.lat.toFixed(2)}|${label.lng.toFixed(2)}`
      const repeated = seen.has(key)
      seen.add(key)
      return !repeated
    })
    .slice(0, MAX_CANDIDATES)
}

/** Elevation figures: how far from the route, how far apart, how many, and the grid the lines are looked for on. */
const CONTOUR_RADIUS_M = 2000
const CONTOUR_SPACING_M = 450
const MAX_CONTOUR_MARKS = 40
const CONTOUR_GRID_M = 80
const CONTOUR_TIER = 9

/**
 * Points on the contour lines of every `intervalM` near the route to write the elevation at, nearest first and spread
 * out. `elevation` is the real (not exaggerated) terrain.
 */
export function contourMarks(route: readonly LngLat[], elevation: (lng: number, lat: number) => number | null, intervalM: number): MapLabel[] {
  if (!route.length) {
    return []
  }
  const distance = distanceToRoute(route)
  const { west, east, south, north } = boundsAround(route, CONTOUR_RADIUS_M)
  const latStep = CONTOUR_GRID_M / 111_195
  const lngStep = latStep / Math.cos((south * Math.PI) / 180)
  const found: MapLabel[] = []
  for (let lat = south; lat <= north; lat += latStep) {
    let previous = elevation(west, lat)
    for (let lng = west + lngStep; lng <= east; lng += lngStep) {
      const next = elevation(lng, lat)
      if (previous !== null && next !== null && Math.floor(previous / intervalM) !== Math.floor(next / intervalM)) {
        const level = Math.max(Math.floor(previous / intervalM), Math.floor(next / intervalM)) * intervalM
        const at = {
          lng: lng - (lngStep * ((next - level) / (next - previous))),
          lat,
        }
        const away = distance(at)
        if (away <= CONTOUR_RADIUS_M) {
          found.push({
            ...at,
            kind: 'contour',
            name: `${level} m`,
            elevationM: level,
            priority: (CONTOUR_TIER * TIER_STEP) + away,
          })
        }
      }
      previous = next
    }
  }
  return found
    .sort((a, b) => a.priority - b.priority)
    .reduce<MapLabel[]>((picked, mark) => (
      picked.length < MAX_CONTOUR_MARKS && picked.every(other => metersBetween(other, mark) >= CONTOUR_SPACING_M)
        ? [...picked, mark]
        : picked
    ), [])
}

const LAYERS = ['mountain_peak', 'place', 'water_name'] as const

/** The named points of one vector tile; points in the tile's buffer belong to its neighbor and are skipped. */
export function parseLabelTile(buffer: ArrayBuffer, x: number, y: number, z: number): OsmFeature[] {
  const tile = new VectorTile(new Pbf(buffer))
  return LAYERS.flatMap((layerName) => {
    const layer = tile.layers[layerName]
    if (!layer) {
      return []
    }
    return Array.from({ length: layer.length }, (_, i) => layer.feature(i)).flatMap((feature) => {
      // 1 = point
      if (feature.type !== 1) {
        return []
      }
      const point = feature.loadGeometry()[0]?.[0]
      if (!point || point.x < 0 || point.y < 0 || point.x >= feature.extent || point.y >= feature.extent) {
        return []
      }
      const geojson = feature.toGeoJSON(x, y, z)
      if (geojson.geometry.type !== 'Point') {
        return []
      }
      const [lng, lat] = geojson.geometry.coordinates
      return [{
        layer: layerName,
        lng,
        lat,
        properties: feature.properties,
      }]
    })
  })
}

/** Null when even the coarsest zoom that still has the names needs more tiles than the budget. */
function labelTileRange(route: readonly LngLat[]): TileRange | null {
  const bounds = boundsAround(route, PEAK_RADIUS_M)
  for (let zoom = TILE_ZOOM; zoom >= MIN_TILE_ZOOM; zoom--) {
    const range = tileRangeFor(bounds, zoom)
    if ((range.x1 - range.x0 + 1) * (range.y1 - range.y0 + 1) <= MAX_TILES) {
      return range
    }
  }
  return null
}

async function fetchOk(url: string): Promise<Response> {
  const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
  if (!response.ok) {
    throw new Error(`Map names failed to load: ${response.status}`)
  }
  return response
}

/**
 * Every named point of the tiles around the route. All-or-nothing, so preview and export never differ by chance.
 * A route too wide for the tile budget gets none.
 */
export async function loadOsmFeatures(route: readonly LngLat[]): Promise<OsmFeature[]> {
  const range = labelTileRange(route)
  if (!range) {
    return []
  }
  const tilejson = await (await fetchOk(TILEJSON_URL)).json() as { tiles?: unknown; }
  const template = Array.isArray(tilejson.tiles) ? text(tilejson.tiles[0]) : null
  if (!template) {
    throw new Error('Map names: no tile URL')
  }
  const { zoom, x0, x1, y0, y1 } = range
  const jobs: Promise<OsmFeature[]>[] = []
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const url = template.replace('{z}', String(zoom)).replace('{x}', String(x)).replace('{y}', String(y))
      jobs.push(fetchOk(url).then(async response => parseLabelTile(await response.arrayBuffer(), x, y, zoom)))
    }
  }
  return (await Promise.all(jobs)).flat()
}
