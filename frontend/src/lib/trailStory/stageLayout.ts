import type { VideoStage } from '@/lib/shareVideo/types'

/** Canvas pixels per video pixel: paused draws sharper, playing draws faster. 0.6 = a 648px wide 9:16 frame. */
export const PAUSED_STAGE_SCALE = 0.6
export const PLAYING_STAGE_SCALE = 0.5
/** Upper bound of the whole canvas, so very wide screens stay affordable; the frame shrinks with it. */
export const MAX_STAGE_PIXELS = 3_500_000

export interface StageInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** CSS pixels, relative to the preview area. */
export interface StageLayout {
  /** The video frame. */
  frame: { x: number; y: number; width: number; height: number; };
  /** The map canvas: shares the frame's center and covers the whole area (it may stick out of it). */
  stage: { x: number; y: number; width: number; height: number; };
}

/** Fits a frame of `aspect` (width / height) inside the insets and centers the map stage on it. */
export function computeStageLayout(area: { width: number; height: number; }, insets: StageInsets, aspect: number): StageLayout {
  const availableWidth = Math.max(0, area.width - insets.left - insets.right)
  const availableHeight = Math.max(0, area.height - insets.top - insets.bottom)
  const frameWidth = Math.floor(Math.min(availableWidth, availableHeight * aspect))
  const frameHeight = frameWidth / aspect
  const centerX = insets.left + (availableWidth / 2)
  const centerY = insets.top + (availableHeight / 2)
  const stageWidth = 2 * Math.max(centerX, area.width - centerX)
  const stageHeight = 2 * Math.max(centerY, area.height - centerY)

  return {
    frame: {
      x: centerX - (frameWidth / 2),
      y: centerY - (frameHeight / 2),
      width: frameWidth,
      height: frameHeight,
    },
    stage: {
      x: centerX - (stageWidth / 2),
      y: centerY - (stageHeight / 2),
      width: stageWidth,
      height: stageHeight,
    },
  }
}

/** Something that floats over the preview, in the same CSS pixels as the area. */
export interface StageObstacle {
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** Space kept from it. */
  gap: number;
}

export interface StageRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function isCovered({ x, y, width, height }: StageRect, { left, top, right, bottom, gap }: StageObstacle) {
  return x < right + gap && x + width > left - gap && y < bottom + gap && y + height > top - gap
}

/**
 * The largest frame that no obstacle covers. It gives way only where it has to: by ending higher (above an obstacle)
 * or further left (beside one). `insets` are what the frame has when nothing is in the way, and what it gets back when
 * there is no room to avoid everything. A pure function of its input, so giving way cannot undo itself.
 */
export function computeClearLayout(
  area: { width: number; height: number; },
  insets: StageInsets,
  aspect: number,
  obstacles: readonly StageObstacle[],
): StageLayout {
  const bottoms = [insets.bottom, ...obstacles.map(o => Math.max(insets.bottom, area.height - o.top + o.gap))]
  const rights = [insets.right, ...obstacles.map(o => Math.max(insets.right, area.width - o.left + o.gap))]
  let best: StageLayout | undefined
  for (const bottom of bottoms) {
    for (const right of rights) {
      const layout = computeStageLayout(area, {
        ...insets,
        bottom,
        right,
      }, aspect)
      if (layout.frame.width > (best?.frame.width ?? 0) && !obstacles.some(o => isCovered(layout.frame, o))) {
        best = layout
      }
    }
  }
  return best ?? computeStageLayout(area, insets, aspect)
}

/**
 * The layout with room for a floating control of `size`: it takes the first of `spots` (top left corners) that
 * covers neither the frame nor an obstacle, so the frame keeps its size. Without one the frame gives way, to the
 * first spot or above the dock (`floor`), whichever leaves it larger.
 */
export function computeLayoutWithControl(
  area: { width: number; height: number; },
  insets: StageInsets,
  aspect: number,
  obstacles: readonly StageObstacle[],
  { size, spots, floor }: { size: number; spots: readonly { x: number; y: number; }[]; floor: number; },
): { layout: StageLayout; spot: { x: number; y: number; }; } {
  const rectAt = (spot: { x: number; y: number; }) => ({
    ...spot,
    width: size,
    height: size,
  })
  const freeSpot = (layout: StageLayout) => spots.find(spot => (
    !obstacles.some(o => isCovered(rectAt(spot), o)) && !isCovered(rectAt(spot), {
      left: layout.frame.x,
      top: layout.frame.y,
      right: layout.frame.x + layout.frame.width,
      bottom: layout.frame.y + layout.frame.height,
      gap: 2,
    })
  ))
  const plain = computeClearLayout(area, insets, aspect, obstacles)
  const free = freeSpot(plain)
  if (free) {
    return {
      layout: plain,
      spot: free,
    }
  }
  const beside = computeClearLayout(area, insets, aspect, [...obstacles, {
    left: spots[0].x,
    top: spots[0].y,
    right: spots[0].x + size,
    bottom: spots[0].y + size,
    gap: 2,
  }])
  const above = computeClearLayout(area, insets, aspect, [...obstacles, {
    left: 0,
    top: floor - size - 2,
    right: area.width,
    bottom: floor,
    gap: 2,
  }])
  const layout = above.frame.width > beside.frame.width ? above : beside
  return {
    layout,
    spot: freeSpot(layout) ?? spots[0],
  }
}

/**
 * The canvas to draw for `layout`: the frame is `size.width * scale` pixels wide whatever its size on screen,
 * unless that would exceed MAX_STAGE_PIXELS. Frame and canvas share their center on whole pixels.
 * Null while there is no room for a frame.
 */
export function computeVideoStage(layout: StageLayout, size: { width: number; height: number; }, scale: number): VideoStage | null {
  const { frame, stage } = layout
  if (frame.width <= 0 || frame.height <= 0) {
    return null
  }
  const wanted = (size.width * scale) / frame.width
  const pixels = stage.width * stage.height * wanted * wanted
  const factor = pixels > MAX_STAGE_PIXELS ? wanted * Math.sqrt(MAX_STAGE_PIXELS / pixels) : wanted
  const frameWidth = Math.max(1, Math.round(frame.width * factor))
  const frameHeight = Math.max(1, Math.round(frameWidth * size.height / size.width))
  const marginX = Math.max(0, Math.floor(((stage.width * factor) - frameWidth) / 2))
  const marginY = Math.max(0, Math.floor(((stage.height * factor) - frameHeight) / 2))

  return {
    width: frameWidth + (marginX * 2),
    height: frameHeight + (marginY * 2),
    frame: {
      x: marginX,
      y: marginY,
      width: frameWidth,
      height: frameHeight,
    },
  }
}

/**
 * Sizes and places the canvas element from its pixels, so that the drawn frame lies on `layout.frame`. Also keeps
 * a frozen picture (while the video is being made) aligned when the area changes size.
 */
export function placeStageCanvas(canvas: HTMLCanvasElement, layout: StageLayout) {
  const framePixels = Number(canvas.dataset.frameWidth)
  if (!framePixels || layout.frame.width <= 0) {
    return
  }
  const cssPerPixel = layout.frame.width / framePixels
  const width = canvas.width * cssPerPixel
  const height = canvas.height * cssPerPixel
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  canvas.style.left = `${layout.frame.x + ((layout.frame.width - width) / 2)}px`
  canvas.style.top = `${layout.frame.y + ((layout.frame.height - height) / 2)}px`
}
