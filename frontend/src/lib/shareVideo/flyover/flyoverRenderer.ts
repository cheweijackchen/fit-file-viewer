import { computeFlatView, lngLatToViewPixel, loadSatelliteBackdrop } from './flatView'
import { createFlyoverCamera } from './flyoverCamera'
import { createFlyoverMap, type FlyoverMapHandle, type FlyoverMapParams } from './flyoverMap'
import { createMapPool, type MapLease } from './flyoverMapPool'
import type { FlyoverTrackPoint } from './route'
import { drawRouteThumbnail } from './routeThumbnail'
import type { ShareRenderData } from '../../shareImage/types'
import type { ShareVideoOptions, VideoContext2D, VideoFrameRenderer } from '../types'

/** Longest wait for tiles / terrain of one exported frame; after that the frame is drawn as it is. */
export const FLYOVER_FRAME_SETTLE_TIMEOUT_MS = 5000

const MARKER_RADIUS = 22
const MARKER_RING_WIDTH = 8
const THUMBNAIL_LINE_WIDTH = 10

/** One map per activity, shared by the renderers that option changes keep rebuilding. */
const flyoverMapPool = createMapPool<FlyoverMapHandle, ShareRenderData, FlyoverMapParams>(createFlyoverMap)

/** Pixel size of the satellite thumbnail backdrop (half the video size is plenty for a carousel card). */
const THUMBNAIL_VIEW = {
  width: 540,
  height: 960 
}

/** Backdrops by activity, so rebuilt renderers (option changes) do not fetch the tiles again. */
const backdropCache = new WeakMap<ShareRenderData, Promise<HTMLCanvasElement>>()

interface Params {
  data: ShareRenderData;
  options: ShareVideoOptions;
  size: { width: number; height: number; };
}

function toTrackPoints(data: ShareRenderData): FlyoverTrackPoint[] {
  return data.trackPoints.map((point, i) => ({
    lat: point.lat,
    lng: point.lng,
    altitudeM: data.timeline?.[i]?.altitudeM ?? 0,
  }))
}

/**
 * Flyover renderer. The camera is a pure function of time (see flyoverCamera); the WebGL map that
 * shows it is created lazily by the first `drawFrame` / `prepareFrame` and freed by `dispose`
 * (the renderer can be drawn again afterwards, which re-creates the map).
 */
export function createFlyoverRenderer({ data, options, size }: Params): VideoFrameRenderer {
  const camera = createFlyoverCamera(toTrackPoints(data), {
    durationMs: options.durationMs,
    cameraDistance: options.cameraDistance,
    aspect: size.width / size.height,
  })
  const routeLngLat = data.trackPoints.map(p => [p.lng, p.lat] as [number, number])

  const colors = {
    track: options.trackColor,
    base: options.baseRouteColors.image,
  }
  let lease: MapLease<FlyoverMapHandle> | null = null
  let failed = false

  /** Joins (or starts) the map shared by every renderer of this activity. */
  function ensureMap(width: number, height: number): Promise<FlyoverMapHandle> {
    if (!lease) {
      lease = flyoverMapPool.acquire(data, {
        route: routeLngLat,
        colors,
        initial: camera.frameAt(0),
        width,
        height,
      })
      const mine = lease
      mine.promise.catch((error: unknown) => {
        if (lease === mine) {
          lease = null
          failed = true
        }
        if (!(error instanceof DOMException && error.name === 'AbortError')) {
          console.error('Flyover map could not be created', error)
        }
      })
    }
    return lease.promise
  }

  function drawPlaceholder(ctx: VideoContext2D) {
    drawRouteThumbnail(ctx, {
      width: size.width,
      height: size.height,
      samples: camera.route.samples,
      background: options.backgroundColors.dark,
      routeColor: options.trackColor,
      lineWidth: size.width * 0.012,
    })
  }

  function drawMarker(ctx: VideoContext2D, map: FlyoverMapHandle, progress: number, scale: number) {
    const at = camera.route.pointAt(progress * camera.totalM)
    const point = map.project(at.lng, at.lat)
    ctx.save()
    ctx.beginPath()
    ctx.arc(point.x * scale, point.y * scale, MARKER_RADIUS, 0, Math.PI * 2)
    ctx.fillStyle = options.markerColor
    ctx.fill()
    ctx.lineWidth = MARKER_RING_WIDTH
    ctx.strokeStyle = options.trackColor
    ctx.stroke()
    ctx.restore()
  }

  let backdrop: HTMLCanvasElement | null = null
  const thumbnailView = computeFlatView(camera.route.center.lat, camera.route.center.lng, camera.flatDistanceM, THUMBNAIL_VIEW.width, THUMBNAIL_VIEW.height)

  /** The final top-down shot without WebGL: satellite tiles, the whole route and its end point. */
  function drawThumbnail(ctx: VideoContext2D) {
    if (!backdrop) {
      drawPlaceholder(ctx)
      return
    }
    const toCanvas = size.width / THUMBNAIL_VIEW.width
    ctx.drawImage(backdrop, 0, 0, size.width, size.height)
    ctx.save()
    ctx.lineWidth = THUMBNAIL_LINE_WIDTH
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = options.trackColor
    ctx.beginPath()
    routeLngLat.forEach(([lng, lat], i) => {
      const p = lngLatToViewPixel(thumbnailView, lng, lat)
      if (i === 0) {
        ctx.moveTo(p.x * toCanvas, p.y * toCanvas)
      } else {
        ctx.lineTo(p.x * toCanvas, p.y * toCanvas)
      }
    })
    ctx.stroke()
    ctx.restore()
    const end = routeLngLat[routeLngLat.length - 1]
    const p = lngLatToViewPixel(thumbnailView, end[0], end[1])
    ctx.save()
    ctx.beginPath()
    ctx.arc(p.x * toCanvas, p.y * toCanvas, MARKER_RADIUS, 0, Math.PI * 2)
    ctx.fillStyle = options.markerColor
    ctx.fill()
    ctx.lineWidth = MARKER_RING_WIDTH
    ctx.stroke()
    ctx.restore()
  }

  return {
    durationMs: camera.durationMs,
    drawThumbnail,
    async loadThumbnail() {
      let pendingBackdrop = backdropCache.get(data)
      if (!pendingBackdrop) {
        pendingBackdrop = loadSatelliteBackdrop(thumbnailView)
        backdropCache.set(data, pendingBackdrop)
        // A failed load must not be cached, or the card would never recover.
        pendingBackdrop.catch(() => backdropCache.delete(data))
      }
      backdrop = await pendingBackdrop
    },
    drawFrame(ctx, tMs) {
      // Map pixels = the canvas being drawn on (preview is smaller than the export).
      const width = ctx.canvas.width
      const height = ctx.canvas.height
      const handle = lease?.handle
      if (!handle) {
        if (!failed) {
          ensureMap(width, height).catch(() => undefined)
        }
        drawPlaceholder(ctx)
        return
      }
      const frame = camera.frameAt(tMs)
      handle.setColors(colors)
      handle.setSize(width, height)
      handle.render(frame)
      // The map canvas can have transparent gaps (tiles not loaded yet); never show the previous frame through them.
      ctx.fillStyle = options.backgroundColors.dark
      ctx.fillRect(0, 0, size.width, size.height)
      ctx.drawImage(handle.canvas, 0, 0, width, height, 0, 0, size.width, size.height)
      drawMarker(ctx, handle, frame.progress, size.width / width)
    },
    async prepareFrame(tMs) {
      const map = await ensureMap(size.width, size.height)
      map.setColors(colors)
      map.setSize(size.width, size.height)
      const frame = camera.frameAt(tMs)
      map.render(frame)
      await map.settle(FLYOVER_FRAME_SETTLE_TIMEOUT_MS)
    },
    dispose() {
      lease?.release()
      lease = null
      failed = false
    },
  }
}
