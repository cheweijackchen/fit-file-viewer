import { backgroundBlurRadius, getBlurredImage } from './backgroundBlur'
import { clamp01 } from './timeline'
import type { BackgroundTransform, VideoBackground, VideoBackgroundColors } from './types'
import type { ShareBackgroundPhoto } from '../shareImage/types'

export const MIN_BACKGROUND_ZOOM = 1
export const MAX_BACKGROUND_ZOOM = 4

export interface CoverRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const DEFAULT_BACKGROUND_TRANSFORM: BackgroundTransform = {
  zoom: 1,
  centerX: 0.5,
  centerY: 0.5,
}

function coverSize(imageW: number, imageH: number, frameW: number, frameH: number, zoom: number) {
  const scale = Math.max(frameW / imageW, frameH / imageH) * zoom
  return {
    width: imageW * scale,
    height: imageH * scale 
  }
}

/** Center range (normalized) that keeps the image covering the frame on one axis. */
function centerRange(frame: number, size: number): { min: number; max: number; } {
  const half = frame / 2 / size
  return {
    min: half,
    max: 1 - half 
  }
}

function clampAxis(value: number, frame: number, size: number): number {
  const { min, max } = centerRange(frame, size)
  return min >= max ? 0.5 : Math.min(max, Math.max(min, value))
}

export function clampBackgroundTransform(
  imageW: number,
  imageH: number,
  frameW: number,
  frameH: number,
  transform: BackgroundTransform,
): BackgroundTransform {
  const zoom = Math.min(MAX_BACKGROUND_ZOOM, Math.max(MIN_BACKGROUND_ZOOM, Number.isFinite(transform.zoom) ? transform.zoom : 1))
  if (imageW <= 0 || imageH <= 0 || frameW <= 0 || frameH <= 0) {
    return {
      zoom,
      centerX: clamp01(transform.centerX),
      centerY: clamp01(transform.centerY) 
    }
  }
  const size = coverSize(imageW, imageH, frameW, frameH, zoom)
  return {
    zoom,
    centerX: clampAxis(transform.centerX, frameW, size.width),
    centerY: clampAxis(transform.centerY, frameH, size.height),
  }
}

/** Where to draw the image so it covers the frame, with `transform` applied and no gaps. */
export function computeCoverRect(
  imageW: number,
  imageH: number,
  frameW: number,
  frameH: number,
  transform: BackgroundTransform,
): CoverRect {
  const safe = clampBackgroundTransform(imageW, imageH, frameW, frameH, transform)
  const size = coverSize(imageW, imageH, frameW, frameH, safe.zoom)
  return {
    x: (frameW / 2) - (safe.centerX * size.width),
    y: (frameH / 2) - (safe.centerY * size.height),
    ...size,
  }
}

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

/** Draws the photo covering the frame (frame units), blurred when `photo.blur` is above 0. */
export function drawCoverPhoto(ctx: Ctx, photo: ShareBackgroundPhoto, frameSize: { width: number; height: number; }) {
  const { image, imageWidth, imageHeight, transform } = photo
  const rect = computeCoverRect(imageWidth, imageHeight, frameSize.width, frameSize.height, transform)
  const radius = backgroundBlurRadius(photo.blur ?? 0, frameSize.width, frameSize.height)
  const source = radius > 0 && rect.width > 0
    ? getBlurredImage(image, imageWidth, imageHeight, radius * (imageWidth / rect.width))
    : image
  ctx.drawImage(source, rect.x, rect.y, rect.width, rect.height)
}

export function drawVideoBackground(
  ctx: Ctx,
  background: VideoBackground,
  frameSize: { width: number; height: number; },
  colors: VideoBackgroundColors,
) {
  ctx.save()
  if (background.kind === 'image') {
    ctx.fillStyle = colors.dark
    ctx.fillRect(0, 0, frameSize.width, frameSize.height)
    drawCoverPhoto(ctx, background, frameSize)
  } else {
    ctx.fillStyle = background.kind === 'light' ? colors.light : colors.dark
    ctx.fillRect(0, 0, frameSize.width, frameSize.height)
  }
  ctx.restore()
}
