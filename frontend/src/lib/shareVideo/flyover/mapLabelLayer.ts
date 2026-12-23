import { MAP_VERTICAL_FOV_RAD } from './constants'
import type { ElevationSampler } from './demSampler'
import type { FlyoverCamera, FlyoverFrame } from './flyoverCamera'
import { overlayShadeColor, overlayTextColor, setFont } from './flyoverStatsText'
import { type LabelItem, type LabelRun, type LabelView, placeLabels, planLabels, projectPoint, type Rect, runAlpha, runAt } from './labelLayout'
import { MAP_ATTRIBUTION_RESERVE } from './mapAttribution'
import { toCameraPose } from './mapCamera'
import type { MapLabel } from './mapLabelData'
import type { ShareVideoOptions, VideoContext2D } from '../types'
import { frameUnit } from '../videoSize'

/** Sizes in video units (1080 wide), readable on a phone. */
const PEAK_FONT = 34
const ELEVATION_FONT = 26
const PLACE_FONT = 30
const CONTOUR_FONT = 24
const PEAK_ICON = 16
const PLACE_ICON = 10
const ICON_GAP = 8
const ROW_HEIGHT = 1.15
const HALO_WIDTH = 7
const HALO_ALPHA = 0.85
/** Radius kept free around the moving point. */
const MARKER_CLEAR = 46

interface Params {
  labels: readonly MapLabel[];
  camera: FlyoverCamera;
  terrain: ElevationSampler | null;
  exaggeration: number;
  options: ShareVideoOptions;
  size: { width: number; height: number; };
  /** What the overlay covers at a time, in video units. */
  occupied?: (ctx: VideoContext2D, tMs: number) => Rect[];
}

export interface MapLabelLayer {
  /** The video's labels at `tMs`. */
  draw: (ctx: VideoContext2D, tMs: number) => void;
  /** Labels for another viewpoint (`bounds` in video units, may reach outside the frame). */
  drawView: (ctx: VideoContext2D, frame: FlyoverFrame, bounds: Rect) => void;
}

function lines(label: MapLabel): { text: string; size: number; }[] {
  if (label.kind !== 'peak') {
    return [{
      text: label.name,
      size: label.kind === 'place' ? PLACE_FONT : CONTOUR_FONT,
    }]
  }
  return [
    {
      text: label.name,
      size: PEAK_FONT,
    },
    ...(label.elevationM === null
      ? []
      : [{
        text: `${label.elevationM} m`,
        size: ELEVATION_FONT,
      }]),
  ]
}

export function createMapLabelLayer({ labels, camera, terrain, exaggeration, options, size, occupied }: Params): MapLabelLayer {
  const items: LabelItem[] = []
  let runs: LabelRun[][] | null = null

  /** Text is measured once, on the first draw (the fonts are loaded by then). */
  function measure(ctx: VideoContext2D) {
    if (items.length === labels.length) {
      return
    }
    ctx.save()
    for (const label of labels) {
      const rows = lines(label)
      const width = Math.max(...rows.map((row) => {
        setFont(ctx, 700, row.size, options.fonts.text)
        return ctx.measureText(row.text).width
      }))
      const icon = label.kind === 'peak' ? PEAK_ICON : PLACE_ICON
      const textHeight = rows.reduce((sum, row) => sum + (row.size * ROW_HEIGHT), 0)
      // A contour figure is written across its line: no icon, centered on the point.
      const onLine = label.kind === 'contour'
      items.push({
        lng: label.lng,
        lat: label.lat,
        altM: exaggeration > 0 ? (terrain?.(label.lng, label.lat) ?? ((label.elevationM ?? 0) * exaggeration)) : 0,
        width: width + HALO_WIDTH,
        // Otherwise the icon sits on the point and the text stacks above it.
        height: onLine ? textHeight : textHeight + ICON_GAP + icon,
        ...(onLine && {
          offset: textHeight / 2,
          minor: true,
        }),
      })
    }
    ctx.restore()
  }

  function viewOf(frame: FlyoverFrame, bounds: Rect): LabelView {
    const ground = terrain?.(frame.camera.target.lng, frame.camera.target.lat) ?? (exaggeration > 0 ? frame.camera.target.altM : 0)
    const view: LabelView = {
      pose: toCameraPose(frame.camera, ground),
      focal: size.height / 2 / Math.tan(MAP_VERTICAL_FOV_RAD / 2),
      center: {
        x: size.width / 2,
        y: size.height / 2,
      },
      bounds,
      reserved: [{
        left: 0,
        right: size.width,
        top: size.height - (MAP_ATTRIBUTION_RESERVE * frameUnit(size, 1080)),
        bottom: size.height,
      }],
      terrain: exaggeration > 0 ? terrain : null,
    }
    const at = camera.route.pointAt(frame.progress * camera.totalM)
    const altM = exaggeration > 0 ? (terrain?.(at.lng, at.lat) ?? (at.altM * exaggeration)) : 0
    const marker = frame.markerAlpha > 0.01 ? projectPoint(view, at.lng, at.lat, altM) : null
    if (marker) {
      const radius = MARKER_CLEAR * (options.markerScale ?? 1)
      view.reserved.push({
        left: marker.x - radius,
        right: marker.x + radius,
        top: marker.y - radius,
        bottom: marker.y + radius,
      })
    }
    return view
  }

  const frameBounds = {
    left: 0,
    top: 0,
    right: size.width,
    bottom: size.height,
  }

  function drawLabel(ctx: VideoContext2D, label: MapLabel, x: number, y: number, offset: number, alpha: number) {
    const icon = label.kind === 'peak' ? PEAK_ICON : PLACE_ICON
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.lineJoin = 'round'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'bottom'
    ctx.strokeStyle = overlayShadeColor(options, HALO_ALPHA)
    ctx.fillStyle = overlayTextColor(options)
    ctx.lineWidth = HALO_WIDTH
    if (label.kind === 'contour') {
      setFont(ctx, 600, CONTOUR_FONT, options.fonts.numeric)
      ctx.textBaseline = 'middle'
      ctx.strokeText(label.name, x, y)
      ctx.fillText(label.name, x, y)
      ctx.restore()
      return
    }
    ctx.beginPath()
    if (label.kind === 'peak') {
      ctx.moveTo(x, y - icon)
      ctx.lineTo(x + (icon * 0.65), y)
      ctx.lineTo(x - (icon * 0.65), y)
      ctx.closePath()
    } else {
      ctx.arc(x, y - (icon / 2), icon / 2, 0, Math.PI * 2)
    }
    ctx.stroke()
    ctx.fill()
    let bottom = y - icon - ICON_GAP
    if (offset !== 0) {
      bottom = y + offset
      // A leader from the point to its raised or hung label.
      const height = lines(label).reduce((sum, row) => sum + (row.size * ROW_HEIGHT), 0)
      const [from, to] = offset < 0 ? [y - icon, bottom] : [y, bottom - height]
      for (const [width, style] of [[HALO_WIDTH, ctx.strokeStyle], [HALO_WIDTH / 3, ctx.fillStyle]] as const) {
        ctx.save()
        ctx.lineWidth = width
        ctx.strokeStyle = style
        ctx.beginPath()
        ctx.moveTo(x, from)
        ctx.lineTo(x, to)
        ctx.stroke()
        ctx.restore()
      }
    }
    for (const row of [...lines(label)].reverse()) {
      setFont(ctx, 700, row.size, options.fonts.text)
      ctx.strokeText(row.text, x, bottom)
      ctx.fillText(row.text, x, bottom)
      bottom -= row.size * ROW_HEIGHT
    }
    ctx.restore()
  }

  /** The video's view at `t`, without the areas the overlay covers then. */
  function videoViewAt(ctx: VideoContext2D, t: number): LabelView {
    const view = viewOf(camera.frameAt(t), frameBounds)
    if (occupied) {
      ctx.save()
      view.reserved.push(...occupied(ctx, t))
      ctx.restore()
    }
    return view
  }

  return {
    draw(ctx, tMs) {
      measure(ctx)
      runs ??= planLabels(items, t => videoViewAt(ctx, t), camera.durationMs)
      const view = viewOf(camera.frameAt(tMs), frameBounds)
      items.forEach((item, i) => {
        const alpha = runAlpha(runs![i], tMs, camera.durationMs)
        const point = alpha > 0 ? projectPoint(view, item.lng, item.lat, item.altM) : null
        if (point) {
          drawLabel(ctx, labels[i], point.x, point.y, runAt(runs![i], tMs)!.offset, alpha)
        }
      })
    },
    drawView(ctx, frame, bounds) {
      measure(ctx)
      for (const { index, x, y, offset } of placeLabels(items, viewOf(frame, bounds))) {
        drawLabel(ctx, labels[index], x, y, offset, 1)
      }
    },
  }
}
