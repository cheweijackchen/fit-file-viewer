import type { JumpToOptions, Map as MapLibreMap, SkySpecification, StyleSpecification } from 'maplibre-gl'
import { FLYOVER_SKY, MAP_VERTICAL_FOV_RAD } from './constants'
import type { FlyoverFrame } from './flyoverCamera'
import { lineWidthScale, toCameraPose } from './mapCamera'
import { watchMapErrors } from './mapErrors'
import { settleMap } from './mapSettle'
import { SATELLITE_TILES, TERRAIN_EXAGGERATION, TERRARIUM_TILES } from '../../mapTiles'

const SOURCE_SATELLITE = 'flyover-satellite'
const SOURCE_TERRAIN = 'flyover-terrain'
const SOURCE_ROUTE = 'flyover-route'
const LAYER_BASE = 'flyover-route-base'
const LAYER_PROGRESS = 'flyover-route-progress'

/** Line widths are designed for a 1920 px tall frame, scaled with the real canvas height and the camera's height above ground. */
const REFERENCE_HEIGHT_PX = 1920
const BASE_LINE_WIDTH = 8
const PROGRESS_LINE_WIDTH = 14
const BASE_LINE_OPACITY = 0.55
const TRANSPARENT = 'rgba(0, 0, 0, 0)'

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
  /** Where the camera starts (the first frame), to avoid loading tiles of the wrong place first. */
  initial: FlyoverFrame;
  width: number;
  height: number;
  /** Satellite + terrain only, no route source or layers (a map that only exists to warm the tile cache). */
  withoutRoute?: boolean;
}

export interface FlyoverMapHandle {
  /** Changes the route colors without rebuilding the map. */
  setColors: (colors: FlyoverMapColors) => void;
  /** Changes line widths / visibility of the remaining route without rebuilding the map. */
  setRouteStyle: (style: FlyoverRouteStyle) => void;
  /** Shows / hides the sky and horizon fog without rebuilding the map. */
  setSky: (visible: boolean) => void;
  /**
   * Resizes the map (and thus its canvas, `pixelRatio` is 1) if needed. `lineHeight` = height of the video frame the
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

export function buildStyle({ route, colors, withoutRoute, sky, routeStyle = DEFAULT_ROUTE_STYLE }: Pick<FlyoverMapParams, 'route' | 'colors' | 'withoutRoute' | 'routeStyle' | 'sky'>): StyleSpecification {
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
    sources: {
      [SOURCE_SATELLITE]: {
        type: 'raster',
        tiles: [SATELLITE_TILES],
        tileSize: 256,
        maxzoom: 19,
      },
      [SOURCE_TERRAIN]: {
        type: 'raster-dem',
        encoding: 'terrarium',
        tiles: [TERRARIUM_TILES],
        tileSize: 256,
        maxzoom: 15,
      },
      ...routeSources,
    },
    layers: [
      {
        id: 'flyover-satellite',
        type: 'raster',
        source: SOURCE_SATELLITE,
        paint: { 'raster-fade-duration': 0 }
      },
      ...(withoutRoute ? [] : routeLayers()),
    ],
    terrain: {
      source: SOURCE_TERRAIN,
      exaggeration: TERRAIN_EXAGGERATION 
    },
  } as StyleSpecification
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
 * An off-screen MapLibre map (satellite + 3D terrain + the route) whose canvas the flyover template copies
 * into the video frame. `pixelRatio` is 1 so the canvas is exactly `width x height`.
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
  container.style.width = `${params.width}px`
  container.style.height = `${params.height}px`
  document.body.appendChild(container)

  let map: MapLibreMap
  try {
    map = new MapLibre({
      container,
      style: buildStyle(params),
      interactive: false,
      attributionControl: false,
      pixelRatio: 1,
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
  let lineHeight = params.height
  let fovRad = MAP_VERTICAL_FOV_RAD
  let lastProgress = -1
  let altitudeScale = 1
  const disposal = new AbortController()
  let colors = params.colors
  let routeStyle = params.routeStyle ?? DEFAULT_ROUTE_STYLE
  let skyVisible = params.sky ?? false
  const errors = watchMapErrors(map)
  /** Where the last render put the camera. */
  let appliedCamera: JumpToOptions = {}

  function applyLineWidths() {
    if (params.withoutRoute) {
      return
    }
    const scale = (lineHeight / REFERENCE_HEIGHT_PX) * altitudeScale * routeStyle.widthScale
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
    map.jumpTo(options)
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
  }

  function reapplyAfterFailure(): boolean {
    if (!errors.takeFailure()) {
      return false
    }
    map.jumpTo(appliedCamera)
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
    canvas: map.getCanvas(),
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
    setSize(nextWidth, nextHeight, nextLineHeight = nextHeight) {
      const resized = nextWidth !== width || nextHeight !== height
      if (!resized && nextLineHeight === lineHeight) {
        return
      }
      width = nextWidth
      height = nextHeight
      lineHeight = nextLineHeight
      if (resized) {
        container.style.width = `${width}px`
        container.style.height = `${height}px`
        map.resize()
      }
      applyLineWidths()
    },
    setVerticalFov(next) {
      if (next === fovRad) {
        return
      }
      fovRad = next
      map.setVerticalFieldOfView((next * 180) / Math.PI)
    },
    groundAt,
    render,
    settle: timeoutMs => settleMap(map, timeoutMs, disposal.signal, reapplyAfterFailure),
    project(lng, lat) {
      const point = map.project([lng, lat])
      return {
        x: point.x,
        y: point.y 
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
