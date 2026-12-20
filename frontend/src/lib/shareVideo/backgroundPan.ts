import { clampBackgroundTransform, computeCoverRect, MAX_BACKGROUND_ZOOM, MIN_BACKGROUND_ZOOM } from './background'
import type { BackgroundTransform } from './types'

/**
 * Pans the background by a pointer drag expressed in frame (template) pixels: the image follows
 * the pointer, so the image center moves the opposite way. The result is clamped so the image
 * always covers the frame.
 */
export function panBackgroundTransform(
  imageW: number,
  imageH: number,
  frameW: number,
  frameH: number,
  transform: BackgroundTransform,
  deltaX: number,
  deltaY: number,
): BackgroundTransform {
  const rect = computeCoverRect(imageW, imageH, frameW, frameH, transform)
  if (!(rect.width > 0) || !(rect.height > 0)) {
    return transform
  }
  return clampBackgroundTransform(imageW, imageH, frameW, frameH, {
    ...transform,
    centerX: transform.centerX - (deltaX / rect.width),
    centerY: transform.centerY - (deltaY / rect.height),
  })
}

/** Converts a pointer delta in preview (CSS) pixels to frame (template) pixels. */
export function previewDeltaToFrame(delta: number, previewSize: number, frameSize: number): number {
  return previewSize > 0 ? delta * (frameSize / previewSize) : 0
}

/**
 * Zooms the background to `nextZoom` while keeping the image point under the anchor (frame pixels)
 * where it is. When the zoom or the cover bounds get clamped the anchor may drift, but the image
 * always keeps covering the frame.
 */
export function zoomBackgroundTransformAt(
  imageW: number,
  imageH: number,
  frameW: number,
  frameH: number,
  transform: BackgroundTransform,
  nextZoom: number,
  anchorX: number,
  anchorY: number,
): BackgroundTransform {
  const rect = computeCoverRect(imageW, imageH, frameW, frameH, transform)
  if (!(rect.width > 0) || !(rect.height > 0) || !Number.isFinite(nextZoom)
    || !Number.isFinite(anchorX) || !Number.isFinite(anchorY)) {
    return transform
  }
  const zoom = Math.min(MAX_BACKGROUND_ZOOM, Math.max(MIN_BACKGROUND_ZOOM, nextZoom))
  const ratio = zoom / clampBackgroundTransform(imageW, imageH, frameW, frameH, transform).zoom
  const nextWidth = rect.width * ratio
  const nextHeight = rect.height * ratio
  // Relative position of the anchor on the image, then the center that keeps it under the anchor.
  const u = (anchorX - rect.x) / rect.width
  const v = (anchorY - rect.y) / rect.height
  return clampBackgroundTransform(imageW, imageH, frameW, frameH, {
    zoom,
    centerX: u + (((frameW / 2) - anchorX) / nextWidth),
    centerY: v + (((frameH / 2) - anchorY) / nextHeight),
  })
}
