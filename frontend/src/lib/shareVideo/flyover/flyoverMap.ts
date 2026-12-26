import type { JumpToOptions, LayerSpecification, Map as MapLibreMap, SkySpecification, SourceSpecification, StyleSpecification } from 'maplibre-gl'
import { FLYOVER_LINE_REFERENCE_HEIGHT as REFERENCE_HEIGHT_PX, FLYOVER_SKY, MAP_VERTICAL_FOV_RAD } from './constants'
import { BASE_PREFIX, type VectorBaseStyle } from './flyoverBaseMap'
import type { FlyoverFrame } from './flyoverCamera'
import {
  CONTOUR_INDEX_WIDTH, CONTOUR_LINE_WIDTH, contourLayers, contourPaint, contourSource, LAYER_CONTOUR_LINE, loadContourTiles,
  SOURCE_CONTOUR,
} from './flyoverContours'
import { lineWidthScale, toCameraPose } from './mapCamera'
import { watchMapErrors } from './mapErrors'
import { settleMap } from './mapSettle'
import { withTerrainFallback } from './terrainFallback'
import { SATELLITE_TILES, TERRAIN_EXAGGERATION, TERRARIUM_TILES } from '../../mapTiles'
import type { FlyoverBaseMap } from '../types'

const SOURCE_SATELLITE = 'flyover-satellite'
const SOURCE_TERRAIN = 'flyover-terrain'
const SOURCE_ROUTE = 'flyover-route'
const LAYER_SATELLITE = 'flyover-satellite'
const LAYER_HILLSHADE = 'flyover-hillshade'
const LAYER_BASE = 'flyover-route-base'
const LAYER_PROGRESS = 'flyover-route-progress'

const BASE_LINE_WIDTH = 8
const PROGRESS_LINE_WIDTH = 14
const BASE_LINE_OPACITY = 0.55
const TRANSPARENT = 'rgba(0, 0, 0, 0)'
const SATELLITE_MAXZOOM = 19
/**
 * A flat map is seen from a few hundred meters above sea level, which asks for the finest tiles. In the mountains
 * those only say "Map data not yet available", so a flat map stops earlier and scales up what exists.
 */
const FLAT_SATELLITE_MAXZOOM = 17

function satelliteSource(exaggeration: number): SourceSpecification {
  return {
    type: 'raster',
    tiles: [SATELLITE_TILES],
    tileSize: 256,
    maxzoom: exaggeration > 0 ? SATELLITE_MAXZOOM : FLAT_SATELLITE_MAXZOOM,
  }
}
/**
 * The standard map's labels and lines are sized in CSS pixels. The map is laid out as if the video frame were this
 * tall, so preview and export (different canvas sizes) show the same labels, readable on a phone.
 */
const STANDARD_FRAME_CSS_HEIGHT = 960
/** A basemap or terrain change shows after this long even if some of its tiles are still on their way. */
const HOLD_TIMEOUT_MS = 6000

function pixelRatioFor(baseMap: FlyoverBaseMap, lineHeight: number): number {
  return baseMap === 'standard' ? Math.min(2, Math.max(0.5, lineHeight / STANDARD_FRAME_CSS_HEIGHT)) : 1
}

export interface FlyoverMapColors {
  /** Travelled part of the route. */
  track: string;
  /** Faint full route. */
  base: string;
}

export interface FlyoverRouteStyle {
  /** Multiplies both line widths. */
  widthScale: number;
  /** false hides the faint full route, leaving only the travelled part. */
  showRemaining: boolean;
}

const DEFAULT_ROUTE_STYLE: FlyoverRouteStyle = {
  widthScale: 1,
  showRemaining: true,
}

export interface FlyoverMapParams {
  /** [lng, lat] of every track point, in order. */
  route: [number, number][];
  colors: FlyoverMapColors;
  /** Absent = normal widths, whole route shown. */
  routeStyle?: FlyoverRouteStyle;
  /** Draws the sky and the horizon fog; absent = neither. */
  sky?: boolean;
  /** The standard (vector) basemap; absent = satellite imagery. */
  baseStyle?: VectorBaseStyle | null;
  /** Vertical stretch of the 3D terrain, 0 = flat; absent = `TERRAIN_EXAGGERATION`. */
  terrainExaggeration?: number;
  /** Where the camera starts (the first frame), to avoid loading tiles of the wrong place first. */
  initial: FlyoverFrame;
  /** Contour lines, right below the route; absent = none. */
  contours?: boolean;
  /** Hides the standard map's own place names (the video draws its own instead); absent = shown. */
  hideBaseLabels?: boolean;
  width: number;
  height: number;
  /** As in `setSize`, for the first render; absent = `height`. */
  lineHeight?: number;
  /** Basemap + terrain only, no route source or layers (a map that only exists to warm the tile cache). */
  withoutRoute?: boolean;
}

export interface FlyoverMapHandle {
  /** Changes the route colors without rebuilding the map. */
  setColors: (colors: FlyoverMapColors) => void;
  /** Changes line widths / visibility of the remaining route without rebuilding the map. */
  setRouteStyle: (style: FlyoverRouteStyle) => void;
  /** Shows / hides the sky and horizon fog without rebuilding the map. */
  setSky: (visible: boolean) => void;
  /** Switches the basemap (null = satellite). */
  setBaseMap: (style: VectorBaseStyle | null) => void;
  /** The basemap in `canvas`, which lags behind `setBaseMap` while `isHolding`. */
  shownBaseMap: () => FlyoverBaseMap;
  /**
   * true while `canvas` is still the picture from before a basemap or terrain change, so that a half-loaded map is never
   * shown. `project` already answers for the new map.
   */
  isHolding: () => boolean;
  setContours: (visible: boolean) => void;
  /** Hides / shows the standard map's own place names. */
  setBaseLabelsHidden: (hidden: boolean) => void;
  /** Called when the contour lines cannot be loaded, at once if they already failed. */
  setOverlayErrorListener: (listener: (() => void) | null) => void;
  /** Vertical stretch of the 3D terrain; 0 = flat. */
  setTerrain: (exaggeration: number) => void;
  /** Called when tiles of the current basemap fail, at once if some already have. */
  setBaseMapErrorListener: (listener: (() => void) | null) => void;
  /**
   * Resizes the map (and thus its canvas, `width` x `height`) if needed. `lineHeight` = height of the video frame the
   * line widths are sized for; absent = the whole map.
   */
  setSize: (width: number, height: number, lineHeight?: number) => void;
  /** Vertical field of view (radians) if it changed; takes effect for the cameras rendered afterwards. */
  setVerticalFov: (fovRad: number) => void;
  /** Terrain height the map currently draws at a coordinate; null without terrain. */
  groundAt: (lng: number, lat: number) => number | null;
  /** Applies the frame (camera + travelled share) and renders synchronously. */
  render: (frame: FlyoverFrame) => void;
  /** Re-renders until all tiles and terrain are loaded, or `timeoutMs` passed. Resolves either way. */
  settle: (timeoutMs: number) => Promise<void>;
  /** Screen position (map canvas pixels) of a coordinate, terrain-aware. */
  project: (lng: number, lat: number) => { x: number; y: number; };
  canvas: HTMLCanvasElement;
  dispose: () => void;
}

/**
 * Everything before `progress` (a fraction of the line) in `color`, the rest transparent. Always a step expression:
 * MapLibre lays out and reuses a line's gradient texture differently for steps and plain colors, and switching between
 * them at the ends of the route (progress 0 / 1) left stale pieces of the previous loop's gradient on screen.
 */
export function progressGradient(progress: number, color: string): unknown {
  // line-progress is within [0, 1]: a stop at 0 colors nothing, a stop above 1 colors everything.
  const stop = progress <= 0 ? 0 : (progress >= 1 ? 2 : progress)
  return ['step', ['line-progress'], color, stop, TRANSPARENT]
}

function satelliteLayer(visible: boolean): LayerSpecification {
  return {
    id: LAYER_SATELLITE,
    type: 'raster',
    source: SOURCE_SATELLITE,
    ...(!visible && { layout: { visibility: 'none' } }),
    paint: { 'raster-fade-duration': 0 },
  }
}

/**
 * Relief shading of the standard map, whose plain colors otherwise hide the shape of the 3D terrain. Same colors as the
 * Trail Map, but softer, as a video sits closer to the ground where the full strength turns the land gray. The light
 * stays in the north-west: the camera keeps turning, and light tied to the view would make slopes change brightness.
 */
const HILLSHADE_LAYER: LayerSpecification = {
  id: LAYER_HILLSHADE,
  type: 'hillshade',
  source: SOURCE_TERRAIN,
  paint: {
    'hillshade-exaggeration': 0.3,
    'hillshade-shadow-color': '#000000',
    'hillshade-highlight-color': '#ffffff',
    'hillshade-accent-color': '#000000',
    'hillshade-illumination-anchor': 'map',
    'hillshade-illumination-direction': 315,
  },
}

/** The standard map's layers with the relief shading above the ground colors, below roads and labels. */
function standardLayers(style: VectorBaseStyle): LayerSpecification[] {
  const isRoad = ({ id }: LayerSpecification) => ['road', 'tunnel', 'bridge'].some(kind => id.startsWith(`${BASE_PREFIX}${kind}`))
  const firstRoad = style.layers.findIndex(isRoad)
  const at = firstRoad < 0 ? style.layers.length : firstRoad
  return [...style.layers.slice(0, at), HILLSHADE_LAYER, ...style.layers.slice(at)]
}

/** Whether a layer of the standard map shows while that map does. */
function isBaseLayerShown(layer: LayerSpecification, { labelsHidden, exaggeration }: { labelsHidden: boolean; exaggeration: number; }): boolean {
  if (layer.id === LAYER_HILLSHADE) {
    return exaggeration > 0
  }
  return !(labelsHidden && isPlaceLabel(layer))
}

/** The standard map's layers that name places; road names stay. */
function isPlaceLabel(layer: LayerSpecification): boolean {
  return layer.type === 'symbol' && ['place', 'poi', 'water_name'].includes(layer['source-layer'] ?? '')
}

/**
 * Layer order: standard map (with its relief shading), satellite (on top of it, hidden while the standard map shows), contour lines, then the
 * route.
 */
export function buildStyle({
  route, colors, withoutRoute, sky, baseStyle, terrainExaggeration = TERRAIN_EXAGGERATION, routeStyle = DEFAULT_ROUTE_STYLE,
  hideBaseLabels, contourTiles,
}: Pick<FlyoverMapParams, 'route' | 'colors' | 'withoutRoute' | 'routeStyle' | 'sky' | 'baseStyle' | 'terrainExaggeration' | 'hideBaseLabels'> & {
  /** Tile URL of the contour lines; absent = none. */
  contourTiles?: string | null;
}): StyleSpecification {
  const shown = {
    labelsHidden: hideBaseLabels ?? false,
    exaggeration: terrainExaggeration,
  }
  const baseLayers = (baseStyle ? standardLayers(baseStyle) : []).map(layer => (isBaseLayerShown(layer, shown)
    ? layer
    : {
      ...layer,
      layout: {
        ...layer.layout,
        visibility: 'none',
      },
    } as LayerSpecification))
  const routeSources = withoutRoute
    ? {}
    : {
      [SOURCE_ROUTE]: {
        type: 'geojson',
        lineMetrics: true,
        data: {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: route 
          },
        },
      },
    }
  const routeLayers = () => [
    {
      id: LAYER_BASE,
      type: 'line',
      source: SOURCE_ROUTE,
      layout: {
        'line-cap': 'round',
        'line-join': 'round' 
      },
      paint: {
        'line-color': colors.base,
        'line-opacity': routeStyle.showRemaining ? BASE_LINE_OPACITY : 0,
        'line-width': BASE_LINE_WIDTH,
      },
    },
    {
      id: LAYER_PROGRESS,
      type: 'line',
      source: SOURCE_ROUTE,
      layout: {
        'line-cap': 'round',
        'line-join': 'round' 
      },
      paint: {
        'line-width': PROGRESS_LINE_WIDTH,
        'line-gradient': progressGradient(0, colors.track),
      },
    },
  ]
  return {
    version: 8,
    // line-width changes frame by frame; MapLibre's default 300 ms paint transition would make every settle wait for it.
    transition: {
      duration: 0,
      delay: 0 
    },
    ...(sky && { sky: FLYOVER_SKY }),
    ...(baseStyle?.glyphs && { glyphs: baseStyle.glyphs }),
    ...(baseStyle?.sprite && { sprite: baseStyle.sprite }),
    sources: {
      ...baseStyle?.sources,
      [SOURCE_SATELLITE]: satelliteSource(terrainExaggeration),
      [SOURCE_TERRAIN]: {
        type: 'raster-dem',
        encoding: 'terrarium',
        tiles: [TERRARIUM_TILES],
        tileSize: 256,
        maxzoom: 15,
      },
      ...(contourTiles && { [SOURCE_CONTOUR]: contourSource(contourTiles) }),
      ...routeSources,
    },
    layers: [
      ...baseLayers,
      satelliteLayer(!baseStyle),
      ...(contourTiles ? contourLayers(baseStyle ? 'standard' : 'satellite') : []),
      ...(withoutRoute ? [] : routeLayers()),
    ],
    ...(terrainExaggeration > 0 && {
      terrain: {
        source: SOURCE_TERRAIN,
        exaggeration: terrainExaggeration 
      } 
    }),
  } as StyleSpecification
}

/**
 * Keeps the near plane where a map covering only the video frame has it. Returns how to undo that, or null when nothing
 * was changed.
 *
 * MapLibre (5.22) puts the near plane at `height / 50` pixels whatever the field of view. The preview widens the view to
 * cover the whole stage, which moves that plane several times farther from the camera and cuts away the terrain close to
 * it. There is no public setting for it, so this uses the internal `map.transform`; without it the map is left as it is.
 * The override freezes the far plane too: it has to be undone before the camera moves.
 */
export function overrideFrameNearPlane(transform: unknown, fovRad: number): (() => void) | null {
  const t = transform as Partial<{
    height: number;
    farZ: number;
    overrideNearFarZ: (nearZ: number, farZ: number) => void;
    clearNearFarZOverride: () => void;
  }> | undefined
  if (fovRad <= MAP_VERTICAL_FOV_RAD || !t?.height || !t.farZ || typeof t.overrideNearFarZ !== 'function' || typeof t.clearNearFarZOverride !== 'function') {
    return null
  }
  const nearZ = (t.height / 50) * (Math.tan(MAP_VERTICAL_FOV_RAD / 2) / Math.tan(fovRad / 2))
  t.overrideNearFarZ(nearZ, t.farZ)
  return () => t.clearNearFarZOverride?.()
}

function waitForLoad(map: MapLibreMap, timeoutMs: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', finish)
      resolve()
    }
    const timer = setTimeout(finish, timeoutMs)
    signal?.addEventListener('abort', finish)
    map.once('load', finish)
  })
}

/**
 * An off-screen MapLibre map (basemap + 3D terrain + the route) whose canvas the flyover template copies
 * into the video frame. With satellite imagery `pixelRatio` is 1, so the canvas is exactly `width x height`; the
 * standard map uses `pixelRatioFor`, and its canvas can differ by a rounded pixel.
 */
export async function createFlyoverMap(params: FlyoverMapParams, signal?: AbortSignal, loadTimeoutMs = 10_000): Promise<FlyoverMapHandle> {
  const { Map: MapLibre } = await import('maplibre-gl')
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError')
  }

  // Kept in the layout (not display: none) so it has a size, but far outside the viewport.
  const container = document.createElement('div')
  container.setAttribute('aria-hidden', 'true')
  container.style.cssText = 'position:fixed;left:-100000px;top:0;pointer-events:none;'
  let baseMap: FlyoverBaseMap = params.baseStyle ? 'standard' : 'satellite'
  let pixelRatio = pixelRatioFor(baseMap, params.lineHeight ?? params.height)
  container.style.width = `${params.width / pixelRatio}px`
  container.style.height = `${params.height / pixelRatio}px`
  document.body.appendChild(container)

  let contoursFailed = false
  let contourTiles: string | null = null
  if (params.contours) {
    // Without them the video is still made; the failure is reported through the listener.
    contourTiles = await loadContourTiles().catch((error: unknown) => {
      console.error('Contour lines could not be set up', error)
      contoursFailed = true
      return null
    })
    if (signal?.aborted) {
      container.remove()
      throw new DOMException('Aborted', 'AbortError')
    }
  }

  let map: MapLibreMap
  try {
    map = new MapLibre({
      container,
      style: buildStyle({
        ...params,
        contourTiles,
      }),
      interactive: false,
      attributionControl: false,
      pixelRatio,
      fadeDuration: 0,
      maxPitch: 85,
      // The camera is placed by absolute position (see render). With the default, MapLibre re-derives the center
      // elevation from whatever terrain tile happens to be loaded and moves the camera by up to hundreds of meters
      // from one frame to the next (measured: -0 to -474 m), which shows as vertical jitter.
      centerClampedToGround: false,
      canvasContextAttributes: {
        preserveDrawingBuffer: true,
        antialias: true 
      },
    })
  } catch (error) {
    container.remove()
    throw error
  }

  let width = params.width
  let height = params.height
  let lineHeight = params.lineHeight ?? params.height
  let fovRad = MAP_VERTICAL_FOV_RAD
  let lastProgress = -1
  let altitudeScale = 1
  const disposal = new AbortController()
  let colors = params.colors
  let routeStyle = params.routeStyle ?? DEFAULT_ROUTE_STYLE
  let skyVisible = params.sky ?? false
  let exaggeration = params.terrainExaggeration ?? TERRAIN_EXAGGERATION
  /** The last complete picture, shown while a basemap or terrain change loads. */
  let held: { canvas: HTMLCanvasElement; baseMap: FlyoverBaseMap; since: number; } | null = null
  let baseStyle = params.baseStyle ?? null
  let contoursVisible = params.contours ?? false
  let contoursPending: Promise<void> | null = null
  /** The contour source and layers are on the map. */
  let contoursAdded = contourTiles !== null
  let onOverlayError: (() => void) | null = null
  let labelsHidden = params.hideBaseLabels ?? false
  let baseFailed = false
  let onBaseError: (() => void) | null = null
  const errors = watchMapErrors(map, (sourceId) => {
    if (sourceId === SOURCE_CONTOUR) {
      contoursFailed = true
      onOverlayError?.()
      return
    }
    const current = baseMap === 'satellite' ? sourceId === SOURCE_SATELLITE : sourceId.startsWith(BASE_PREFIX)
    if (current) {
      baseFailed = true
      onBaseError?.()
    }
  })
  /** Where the last render put the camera. */
  let appliedCamera: JumpToOptions = {}
  /** Ground height at the target of the last render, for lookups MapLibre cannot answer yet. */
  let lastGroundM = 0
  /** Set while the near plane is overridden (see overrideFrameNearPlane). */
  let restoreNearPlane: (() => void) | null = null

  function releaseNearPlane() {
    restoreNearPlane?.()
    restoreNearPlane = null
  }

  function applyContourSizes() {
    if (!contoursAdded) {
      return
    }
    const lineScale = lineHeight / REFERENCE_HEIGHT_PX / pixelRatio * altitudeScale
    map.setPaintProperty(LAYER_CONTOUR_LINE, 'line-width', ['match', ['get', 'level'], 1, CONTOUR_INDEX_WIDTH * lineScale, CONTOUR_LINE_WIDTH * lineScale])
  }

  function applyContourColors() {
    if (!contoursAdded) {
      return
    }
    const paint = contourPaint(baseMap)
    map.setPaintProperty(LAYER_CONTOUR_LINE, 'line-color', paint.line)
    map.setPaintProperty(LAYER_CONTOUR_LINE, 'line-opacity', paint.opacity)
  }

  /** Adds the contour layers to a map that was created without them. */
  function addContours() {
    contoursPending ??= loadContourTiles().then((url) => {
      if (disposal.signal.aborted) {
        return
      }
      map.addSource(SOURCE_CONTOUR, contourSource(url))
      for (const layer of contourLayers(baseMap)) {
        map.addLayer(layer, params.withoutRoute ? undefined : LAYER_BASE)
      }
      contoursAdded = true
      applyContourVisibility()
      applyContourSizes()
    }).catch((error: unknown) => {
      console.error('Contour lines could not be set up', error)
      contoursFailed = true
      contoursPending = null
      onOverlayError?.()
    })
  }

  function applyContourVisibility() {
    if (!contoursAdded) {
      return
    }
    map.setLayoutProperty(LAYER_CONTOUR_LINE, 'visibility', contoursVisible ? 'visible' : 'none')
  }

  function applyLineWidths() {
    applyContourSizes()
    if (params.withoutRoute) {
      return
    }
    const scale = (lineHeight / REFERENCE_HEIGHT_PX) * altitudeScale * routeStyle.widthScale / pixelRatio
    map.setPaintProperty(LAYER_BASE, 'line-width', BASE_LINE_WIDTH * scale)
    map.setPaintProperty(LAYER_PROGRESS, 'line-width', PROGRESS_LINE_WIDTH * scale)
  }

  /** MapLibre can throw a RangeError while tiles of another zoom level are loading; that must not cost the whole frame. */
  function groundAt(lng: number, lat: number): number | null {
    try {
      return map.queryTerrainElevation([lng, lat])
    } catch (error) {
      console.warn('Could not read the terrain height', error)
      return null
    }
  }

  function setBaseLayersVisible(visible: boolean) {
    const shown = {
      labelsHidden,
      exaggeration,
    }
    for (const layer of baseStyle ? standardLayers(baseStyle) : []) {
      map.setLayoutProperty(layer.id, 'visibility', visible && isBaseLayerShown(layer, shown) ? 'visible' : 'none')
    }
  }

  /** Adds the standard map under the satellite imagery, or shows it again. */
  function showStandard(style: VectorBaseStyle) {
    if (baseStyle) {
      setBaseLayersVisible(true)
      return
    }
    baseStyle = style
    if (style.glyphs) {
      map.setGlyphs(style.glyphs)
    }
    if (style.sprite) {
      map.setSprite(style.sprite as string)
    }
    for (const [id, source] of Object.entries(style.sources)) {
      map.addSource(id, source)
    }
    for (const layer of standardLayers(style)) {
      map.addLayer(layer, LAYER_SATELLITE)
    }
    if (labelsHidden || exaggeration <= 0) {
      setBaseLayersVisible(true)
    }
  }

  /** Keeps a copy of the picture before something that empties the map until new tiles arrive. */
  function hold(shown: FlyoverBaseMap) {
    if (held) {
      held.since = performance.now()
      return
    }
    const source = map.getCanvas()
    const canvas = document.createElement('canvas')
    canvas.width = source.width
    canvas.height = source.height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return
    }
    ctx.drawImage(source, 0, 0)
    held = {
      canvas,
      baseMap: shown,
      since: performance.now(),
    }
  }

  function releaseWhenLoaded() {
    if (!held) {
      return
    }
    const sources = baseMap === 'satellite' ? [SOURCE_SATELLITE] : Object.keys(baseStyle?.sources ?? {})
    const loaded = () => map.areTilesLoaded() && sources.every(id => map.isSourceLoaded(id))
    if (performance.now() - held.since >= HOLD_TIMEOUT_MS || loaded()) {
      held = null
    }
  }

  function jumpTo(options: JumpToOptions) {
    withTerrainFallback(map.terrain, lastGroundM, () => map.jumpTo(options))
  }

  function render(frame: FlyoverFrame) {
    // With sampled terrain the camera already knows the ground height (exact, same for preview and export).
    // Before that, aim at what the map draws now: GPS altitude can be off by tens of meters.
    const { target } = frame.camera
    const ground = frame.groundFromTerrain
      ? target.altM
      : (groundAt(target.lng, target.lat) ?? target.altM)
    const pose = toCameraPose(frame.camera, ground)
    const options = map.calculateCameraOptionsFromCameraLngLatAltRotation(
      [pose.lng, pose.lat],
      pose.altitudeM,
      pose.bearingDeg,
      pose.pitchDeg,
      0,
    )
    // Applying the camera makes the sources look for substitutes, so earlier failures are dealt with here.
    errors.takeFailure()
    appliedCamera = options
    // Both planes follow the camera again while it moves.
    releaseNearPlane()
    lastGroundM = ground
    jumpTo(options)
    restoreNearPlane = overrideFrameNearPlane((map as unknown as { transform?: unknown; }).transform, fovRad)
    const nextAltitudeScale = lineWidthScale(pose.altitudeM, ground)
    if (nextAltitudeScale !== altitudeScale) {
      altitudeScale = nextAltitudeScale
      applyLineWidths()
    }
    if (!params.withoutRoute && frame.progress !== lastProgress) {
      lastProgress = frame.progress
      map.setPaintProperty(LAYER_PROGRESS, 'line-gradient', progressGradient(frame.progress, colors.track))
    }
    map.redraw()
    // After the redraw, which is what requests the new tiles.
    releaseWhenLoaded()
  }

  function reapplyAfterFailure(): boolean {
    if (!errors.takeFailure()) {
      return false
    }
    jumpTo(appliedCamera)
    return true
  }

  await waitForLoad(map, loadTimeoutMs, signal)
  if (signal?.aborted) {
    // Released while loading: free the WebGL context right away instead of keeping it until the load finished.
    map.remove()
    container.remove()
    throw new DOMException('Aborted', 'AbortError')
  }
  applyLineWidths()
  render(params.initial)

  return {
    get canvas() {
      return held?.canvas ?? map.getCanvas()
    },
    isHolding: () => held !== null,
    setColors(next) {
      if (next.track === colors.track && next.base === colors.base) {
        return
      }
      colors = next
      lastProgress = -1
      if (params.withoutRoute) {
        return
      }
      map.setPaintProperty(LAYER_BASE, 'line-color', colors.base)
    },
    setRouteStyle(next) {
      const widthChanged = next.widthScale !== routeStyle.widthScale
      const visibilityChanged = next.showRemaining !== routeStyle.showRemaining
      routeStyle = next
      if (params.withoutRoute) {
        return
      }
      if (widthChanged) {
        applyLineWidths()
      }
      if (visibilityChanged) {
        map.setPaintProperty(LAYER_BASE, 'line-opacity', next.showRemaining ? BASE_LINE_OPACITY : 0)
      }
    },
    setSky(visible) {
      if (visible === skyVisible) {
        return
      }
      skyVisible = visible
      map.setSky(visible ? FLYOVER_SKY : undefined as unknown as SkySpecification)
    },
    setBaseMap(style) {
      const next: FlyoverBaseMap = style ? 'standard' : 'satellite'
      if (next === baseMap) {
        return
      }
      hold(baseMap)
      baseMap = next
      baseFailed = false
      if (style) {
        showStandard(style)
      } else {
        setBaseLayersVisible(false)
      }
      map.setLayoutProperty(LAYER_SATELLITE, 'visibility', style ? 'none' : 'visible')
      applyContourColors()
    },
    setContours(visible) {
      if (visible === contoursVisible) {
        return
      }
      contoursVisible = visible
      if (visible && !contoursAdded) {
        addContours()
      } else {
        applyContourVisibility()
        applyContourColors()
      }
    },
    setBaseLabelsHidden(hidden) {
      if (hidden === labelsHidden) {
        return
      }
      labelsHidden = hidden
      if (baseMap === 'standard') {
        setBaseLayersVisible(true)
      }
    },
    setOverlayErrorListener(listener) {
      onOverlayError = listener
      if (contoursFailed && contoursVisible) {
        listener?.()
      }
    },
    shownBaseMap: () => held?.baseMap ?? baseMap,
    setTerrain(next) {
      if (next === exaggeration) {
        return
      }
      hold(baseMap)
      const flatChanged = (next > 0) !== (exaggeration > 0)
      exaggeration = next
      // A source cannot change its zoom limit, so it is replaced.
      if (flatChanged) {
        map.removeLayer(LAYER_SATELLITE)
        map.removeSource(SOURCE_SATELLITE)
        map.addSource(SOURCE_SATELLITE, satelliteSource(next))
        const above = params.withoutRoute ? undefined : LAYER_BASE
        map.addLayer(satelliteLayer(baseMap === 'satellite'), contoursAdded ? LAYER_CONTOUR_LINE : above)
      }
      map.setTerrain(next > 0 ? {
        source: SOURCE_TERRAIN,
        exaggeration: next 
      } : null)
      if (flatChanged && baseMap === 'standard') {
        setBaseLayersVisible(true)
      }
      // MapLibre moves the center up to the new terrain, and the next camera would be computed from there.
      map.setCenterElevation(0)
    },
    setBaseMapErrorListener(listener) {
      onBaseError = listener
      if (baseFailed) {
        listener?.()
      }
    },
    setSize(nextWidth, nextHeight, nextLineHeight = nextHeight) {
      const nextRatio = pixelRatioFor(baseMap, nextLineHeight)
      const ratioChanged = nextRatio !== pixelRatio
      const resized = ratioChanged || nextWidth !== width || nextHeight !== height
      if (!resized && nextLineHeight === lineHeight) {
        return
      }
      width = nextWidth
      height = nextHeight
      lineHeight = nextLineHeight
      if (resized) {
        releaseNearPlane()
        pixelRatio = nextRatio
        container.style.width = `${width / pixelRatio}px`
        container.style.height = `${height / pixelRatio}px`
        if (ratioChanged) {
          map.setPixelRatio(pixelRatio)
        }
        map.resize()
      }
      applyLineWidths()
    },
    setVerticalFov(next) {
      if (next === fovRad) {
        return
      }
      fovRad = next
      releaseNearPlane()
      map.setVerticalFieldOfView((next * 180) / Math.PI)
    },
    groundAt,
    render,
    async settle(timeoutMs) {
      // Layers still being set up count as loading.
      await contoursPending
      await settleMap(map, timeoutMs, disposal.signal, reapplyAfterFailure)
      // An exported frame is always the current map, settled or timed out.
      held = null
    },
    project(lng, lat) {
      const point = withTerrainFallback(map.terrain, lastGroundM, () => map.project([lng, lat]))
      // Canvas pixels, not the map's CSS pixels.
      return {
        x: point.x * pixelRatio,
        y: point.y * pixelRatio 
      }
    },
    dispose() {
      if (disposal.signal.aborted) {
        return
      }
      disposal.abort()
      map.remove()
      container.remove()
    },
  }
}
