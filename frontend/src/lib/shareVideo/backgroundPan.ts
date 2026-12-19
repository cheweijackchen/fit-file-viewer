import { clampBackgroundTransform, computeCoverRect } from './background'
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
