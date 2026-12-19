import type { ShareStatKey } from '../types'

/**
 * Outline icon geometry for the stat icons, copied from @tabler/icons-react v3.41.1
 * (`dist/esm/icons/Icon<Name>.mjs`, `__iconNode`; MIT). Every icon on Tabler's 24x24 grid is made
 * of plain `path` elements, so they can be drawn with Path2D without any SVG parsing.
 * Only the icons we need are listed here so the icon set is not bundled.
 *
 * `distance` and `pace` are custom icons drawn in the same style (24 grid, stroke 2, round caps/joins);
 * the others match the FIT File Viewer summary cards where one exists there.
 */
export const STAT_ICON_NAMES: Record<ShareStatKey, string> = {
  distance: 'custom-pins-route',
  duration: 'stopwatch',
  pace: 'custom-running-shoe',
  speed: 'gauge',
  avgHeartRate: 'heartbeat',
  maxElevation: 'mountain',
  ascent: 'trending-up',
}

export const STAT_ICON_PATHS: Record<ShareStatKey, readonly string[]> = {
  // Custom icon in Tabler outline style (not from Tabler): two map pins above a short route.
  distance: [
    'M3 6.5a3.5 3.5 0 1 1 7 0c0 2.2 -2.2 4.3 -3.5 5.5c-1.3 -1.2 -3.5 -3.3 -3.5 -5.5z',
    'M14 6.5a3.5 3.5 0 1 1 7 0c0 2.2 -2.2 4.3 -3.5 5.5c-1.3 -1.2 -3.5 -3.3 -3.5 -5.5z',
    'M3.5 19a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0',
    'M6.5 19h9.5',
    'M16 19a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
  ],
  // stopwatch
  duration: [
    'M5 13a7 7 0 1 0 14 0a7 7 0 0 0 -14 0',
    'M14.5 10.5l-2.5 2.5',
    'M17 8l1 -1',
    'M14 3h-4',
  ],
  // Custom icon in Tabler outline style (not from Tabler): running shoe, toe up, thick sole, two laces.
  pace: [
    // Running shoe tilted toe-down (heel top-left), with a midsole line and three laces.
    'M4.5 11.5c-1 -2 -1.2 -4 0 -5.2l4 -2.7l1.8 2.4l3.2 -1.4l2.5 8.9c1 2 3.5 3 4.5 4.5c.8 1.5 -.2 3 -2 2.6l-10 -4.8c-2 -1.2 -3.2 -2.8 -4 -4.3z',
    'M5.6 10.2c1.9 2.8 3.9 4.3 6.4 5.4l6 3',
    'M12.7 7h3',
    'M13.5 9.8h3',
    'M14.3 12.6h3',
  ],
  // gauge
  speed: [
    'M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0',
    'M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0',
    'M13.41 10.59l2.59 -2.59',
    'M7 12a5 5 0 0 1 5 -5',
  ],
  // heartbeat
  avgHeartRate: [
    'M19.5 13.572l-7.5 7.428l-2.896 -2.868m-6.117 -8.104a5 5 0 0 1 9.013 -3.022a5 5 0 1 1 7.5 6.572',
    'M3 13h2l2 3l2 -6l1 3h3',
  ],
  // mountain
  maxElevation: [
    'M3 20h18l-6.921 -14.612a2.3 2.3 0 0 0 -4.158 0l-6.921 14.612',
    'M7.5 11l2 2.5l2.5 -2.5l2 3l2.5 -2',
  ],
  // trending-up
  ascent: [
    'M3 17l6 -6l4 4l8 -8',
    'M14 7l7 0l0 7',
  ],
}

export const TABLER_GRID = 24
/** Tabler's own stroke width on its 24 grid. */
export const TABLER_STROKE_WIDTH = 2

/** Path2D objects for a stat's icon (create once per renderer; Path2D is a browser/worker API). */
export function createStatIconPaths(key: ShareStatKey): Path2D[] {
  return STAT_ICON_PATHS[key].map(d => new Path2D(d))
}

/**
 * Strokes the icon with its top-left corner at (x, y), `size` px tall/wide.
 * `strokeScale` thickens Tabler's 2-unit stroke (1 = original weight).
 */
export function drawStatIcon(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  paths: readonly Path2D[],
  x: number,
  y: number,
  size: number,
  color: string,
  strokeScale = 1,
) {
  const scale = size / TABLER_GRID
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  ctx.strokeStyle = color
  ctx.lineWidth = TABLER_STROKE_WIDTH * strokeScale
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  paths.forEach(path => ctx.stroke(path))
  ctx.restore()
}
