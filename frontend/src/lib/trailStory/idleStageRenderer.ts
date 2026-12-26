import { FLYOVER_LINE_REFERENCE_HEIGHT, FLYOVER_SKY } from '@/lib/shareVideo/flyover/constants'
import { getStandardStyle, loadStandardStyle, type VectorBaseStyle } from '@/lib/shareVideo/flyover/flyoverBaseMap'
import type { FlyoverFrame } from '@/lib/shareVideo/flyover/flyoverCamera'
import { createFlyoverMap, type FlyoverMapHandle, type FlyoverMapParams } from '@/lib/shareVideo/flyover/flyoverMap'
import { createMapPool, type MapLease } from '@/lib/shareVideo/flyover/flyoverMapPool'
import { freeViewCamera, stageVerticalFovRad } from '@/lib/shareVideo/flyover/stageView'
import type { FlyoverBaseMap, StageView, VideoFrameRenderer, VideoStage } from '@/lib/shareVideo/types'
import { FRAME_SIZES } from '@/lib/shareVideo/videoSize'
import { focalLengthPx, type ViewLimits } from './freeView'

/** The stand-in frame without a route: nothing is exported, it only sets how densely the canvas is drawn. */
export const IDLE_FRAME_SIZE = FRAME_SIZES['9:16']
const TAIWAN = {
  west: 120,
  east: 122.05,
  south: 21.85,
  north: 25.35,
}
/** Room left around the island. */
const FIT_MARGIN = 1.1
const METERS_PER_DEG_LAT = (Math.PI / 180) * 6_371_008.8

/** Wide enough to zoom out until the whole island shows on any screen. */
export const IDLE_VIEW_LIMITS: ViewLimits = {
  west: 118,
  east: 124,
  south: 20,
  north: 27,
  maxDistanceM: 2_000_000,
}

/** Straight down, north up, with the whole island on the stage. */
export function idleStartView({ width, height, frame }: VideoStage): StageView {
  const lat = (TAIWAN.south + TAIWAN.north) / 2
  const spanX = (TAIWAN.east - TAIWAN.west) * METERS_PER_DEG_LAT * Math.cos(lat * Math.PI / 180)
  const spanY = (TAIWAN.north - TAIWAN.south) * METERS_PER_DEG_LAT
  const metersPerPx = Math.max(spanX / width, spanY / height) * FIT_MARGIN
  return {
    target: {
      lat,
      lng: (TAIWAN.west + TAIWAN.east) / 2,
    },
    distanceM: metersPerPx * focalLengthPx(frame.height),
    bearingDeg: 0,
    pitchDeg: 0,
    aimOffsetDeg: 0,
  }
}

interface Params {
  baseMap: FlyoverBaseMap;
  /** 0 = flat. */
  terrainExaggeration: number;
  contourLines: boolean;
  onBaseMapError?: () => void;
  onOverlayError?: () => void;
}

export type IdleStageRenderer = Required<Pick<VideoFrameRenderer, 'durationMs' | 'drawStage' | 'viewAt' | 'dispose'>>

/** One map however often the settings rebuild the renderer. */
const MAP_KEY = {}
const mapPool = createMapPool<FlyoverMapHandle, object, FlyoverMapParams>((params, signal) => createFlyoverMap(params, signal))

/** The preview without a route: the same map as the video's, with nothing but the basemap, terrain and contour lines. */
export function createIdleStageRenderer({ baseMap, terrainExaggeration, contourLines, onBaseMapError, onOverlayError }: Params): IdleStageRenderer {
  let lease: MapLease<FlyoverMapHandle> | null = null
  let failed = false
  let styleRequested = false
  let disposed = false
  let lastStage: VideoStage = {
    ...IDLE_FRAME_SIZE,
    frame: {
      x: 0,
      y: 0,
      ...IDLE_FRAME_SIZE,
    },
    view: null,
  }

  const baseStyle = (): VectorBaseStyle | null => (baseMap === 'standard' ? getStandardStyle() : null)
  const toLineHeight = (frameHeightPx: number) => frameHeightPx * (FLYOVER_LINE_REFERENCE_HEIGHT / IDLE_FRAME_SIZE.height)

  function requestStyle() {
    if (baseMap === 'standard' && !styleRequested && !getStandardStyle()) {
      styleRequested = true
      loadStandardStyle().catch((error: unknown) => {
        console.error('The standard map could not be loaded', error)
        // A request that outlives the renderer says nothing about the map now on screen.
        if (!disposed) {
          onBaseMapError?.()
        }
      })
    }
  }

  function toFrame(map: FlyoverMapHandle | null, view: StageView): FlyoverFrame {
    return {
      ...freeViewCamera(view, (lng, lat) => map?.groundAt(lng, lat) ?? null, 0),
      progress: 0,
      markerAlpha: 0,
    }
  }

  function openMap({ width, height, frame }: VideoStage, view: StageView) {
    const mine = mapPool.acquire(MAP_KEY, {
      route: [],
      // There are no route layers to color.
      colors: {
        track: '',
        base: '',
      },
      withoutRoute: true,
      sky: true,
      baseStyle: baseStyle(),
      terrainExaggeration,
      contours: contourLines,
      initial: toFrame(null, view),
      width,
      height,
      lineHeight: toLineHeight(frame.height),
    })
    lease = mine
    mine.promise.catch((error: unknown) => {
      if (lease === mine) {
        lease = null
        failed = true
      }
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        console.error('Could not create the map', error)
      }
    })
  }

  return {
    durationMs: 0,
    drawStage(ctx, _tMs, stage) {
      // A disposed renderer may be drawn again (StrictMode does).
      disposed = false
      lastStage = stage
      const { width, height } = stage
      const view = stage.view ?? idleStartView(stage)
      requestStyle()
      if (!lease && !failed) {
        openMap(stage, view)
      }
      const map = lease?.handle
      if (!map) {
        // Leaves the plain background of the preview in sight.
        ctx.clearRect(0, 0, width, height)
        return false
      }
      map.setSky(true)
      map.setTerrain(terrainExaggeration)
      map.setContours(contourLines)
      // Not before the standard style is there: the map keeps its basemap meanwhile.
      if (baseMap === 'satellite' || getStandardStyle()) {
        map.setBaseMap(baseStyle())
      }
      map.setBaseMapErrorListener(onBaseMapError ?? null)
      map.setOverlayErrorListener(onOverlayError ?? null)
      map.setSize(width, height, toLineHeight(stage.frame.height))
      map.setVerticalFov(stageVerticalFovRad(stage))
      map.render(toFrame(map, view))
      // Behind the pixels the map leaves partly transparent, as on the horizon.
      ctx.fillStyle = FLYOVER_SKY['horizon-color']
      ctx.fillRect(0, 0, width, height)
      ctx.drawImage(map.canvas, 0, 0, map.canvas.width, map.canvas.height, 0, 0, width, height)
      return true
    },
    viewAt: () => idleStartView(lastStage),
    dispose() {
      disposed = true
      lease?.release()
      lease = null
    },
  }
}
