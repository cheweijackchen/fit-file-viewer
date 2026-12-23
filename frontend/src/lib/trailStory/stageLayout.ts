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
