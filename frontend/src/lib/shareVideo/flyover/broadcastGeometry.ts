import { parseOpaqueColor, type Rgb } from '../../shareImage/color'
import type { PathPoint } from '../pathProgress'

export interface Point {
  x: number;
  y: number;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Corners of a plate whose right edge leans left toward the bottom (a broadcast-style slanted tag). */
export function slantedPlate(box: Box, slant: number): Point[] {
  const cut = Math.min(slant, box.width)
  return [
    {
      x: box.x,
      y: box.y 
    },
    {
      x: box.x + box.width,
      y: box.y 
    },
    {
      x: box.x + box.width - cut,
      y: box.y + box.height 
    },
    {
      x: box.x,
      y: box.y + box.height 
    },
  ]
}

function channelLuminance(channel: number): number {
  const c = channel / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function luminance({ r, g, b }: Rgb): number {
  return (0.2126 * channelLuminance(r)) + (0.7152 * channelLuminance(g)) + (0.0722 * channelLuminance(b))
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const NAMED_COLORS: Record<string, Rgb> = {
  white: {
    r: 255,
    g: 255,
    b: 255 
  },
  black: {
    r: 0,
    g: 0,
    b: 0 
  },
}

/** `parseOpaqueColor` plus the two named colors an overlay text color can be (`white`, `black`). */
function parseInkColor(input: string): Rgb | null {
  return parseOpaqueColor(input) ?? NAMED_COLORS[input.trim().toLowerCase()] ?? null
}

/**
 * The ink (text) color that reads best on `plate`: the candidate with the higher contrast ratio.
 * An unparsable plate color falls back to the first candidate; unparsable candidates are skipped.
 */
export function pickInkColor(plate: string, candidates: readonly [string, string]): string {
  const rgb = parseInkColor(plate)
  if (!rgb) {
    return candidates[0]
  }
  const scored = candidates.map(color => ({
    color,
    ratio: (() => {
      const parsed = parseInkColor(color)
      return parsed ? contrastRatio(rgb, parsed) : 0
    })(),
  }))
  return scored[1].ratio > scored[0].ratio ? scored[1].color : scored[0].color
}

const ELLIPSIS = '…'

/** Longest prefix of `text` (plus an ellipsis) whose `measure` width fits `maxWidth`; `text` itself when it fits. */
export function truncateToWidth(text: string, maxWidth: number, measure: (text: string) => number): string {
  if (measure(text) <= maxWidth) {
    return text
  }
  const chars = Array.from(text)
  let low = 0
  let high = chars.length
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (measure(chars.slice(0, mid).join('').trimEnd() + ELLIPSIS) <= maxWidth) {
      low = mid
    } else {
      high = mid - 1
    }
  }
  return low === 0 ? ELLIPSIS : chars.slice(0, low).join('').trimEnd() + ELLIPSIS
}

/** Largest font size (≤ `size`, ≥ `minSize`) at which `widthAt(size)` fits `maxWidth`, assuming width ∝ size. */
export function shrinkToFit(size: number, minSize: number, maxWidth: number, widthAt: (size: number) => number): number {
  const width = widthAt(size)
  if (width <= maxWidth || width <= 0) {
    return size
  }
  return Math.max(minSize, Math.floor((size * maxWidth) / width))
}

export interface MinimapFit {
  /** Maps a local-meter point (x east, y north) into the box; north is up. */
  project: (p: PathPoint) => Point;
}

/** Fits the route's bounding box into `box` (minus `padding`) with equal scale on both axes, centred. */
export function fitMinimap(points: readonly PathPoint[], box: Box, padding: number): MinimapFit {
  const innerWidth = Math.max(1, box.width - (2 * padding))
  const innerHeight = Math.max(1, box.height - (2 * padding))
  if (points.length === 0) {
    return {
      project: () => ({
        x: box.x + (box.width / 2),
        y: box.y + (box.height / 2) 
      }) 
    }
  }
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const p of points) {
    minX = Math.min(minX, p.x)
    maxX = Math.max(maxX, p.x)
    minY = Math.min(minY, p.y)
    maxY = Math.max(maxY, p.y)
  }
  const spanX = maxX - minX
  const spanY = maxY - minY
  const scale = spanX === 0 && spanY === 0
    ? 1
    : Math.min(spanX === 0 ? Infinity : innerWidth / spanX, spanY === 0 ? Infinity : innerHeight / spanY)
  const offsetX = box.x + (box.width / 2) - (((minX + maxX) / 2) * scale)
  const offsetY = box.y + (box.height / 2) + (((minY + maxY) / 2) * scale)
  return {
    project: p => ({
      x: (p.x * scale) + offsetX,
      y: offsetY - (p.y * scale),
    }),
  }
}

/** Indices of at most `limit` evenly strided entries of a list of `count` (always keeping the first and last). */
export function decimateIndices(count: number, limit: number): number[] {
  if (count <= limit || limit < 2) {
    return Array.from({ length: count }, (_, i) => i)
  }
  const step = (count - 1) / (limit - 1)
  return Array.from({ length: limit }, (_, i) => Math.round(i * step))
}

/**
 * The part of a decimated polyline the marker has walked: the points whose original index (`keptIndices`) is at or
 * before `segmentIndex` (the start of the segment the marker is on), then `head` itself. Same position the dot is drawn
 * at, so the line always ends under the dot, however much the line was thinned out.
 */
export function walkedUpTo(points: readonly Point[], keptIndices: readonly number[], segmentIndex: number, head: Point): Point[] {
  const walked: Point[] = []
  for (let i = 0; i < points.length && keptIndices[i] <= segmentIndex; i++) {
    walked.push(points[i])
  }
  walked.push(head)
  return walked
}
