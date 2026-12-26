import { clamp01 } from './timeline'

/**
 * Blur of the background photo. Done on pixels here because `CanvasRenderingContext2D.filter` is off by default in
 * Safari. The photo is shrunk, box blurred and kept; drawing it enlarged completes the blur.
 */

/** Strongest blur as a share of the output frame's short side (43 px on a 1080 px side). */
export const MAX_BLUR_RATIO = 0.04
/** Three box passes are close to a Gaussian. */
const BOX_PASSES = 3
/** Radius aimed for in the shrunken copy: larger radii shrink the photo more instead of costing more. */
const WORK_RADIUS = 4
/** Long side of the largest copy that is blurred. */
const MAX_WORK_SIDE = 1080
/** Radii are rounded to steps of 2^(1/8) so a zoom gesture does not blur again on every move. */
const RADIUS_STEPS_PER_OCTAVE = 8
/** Blurred copies kept per photo (portrait and landscape templates need different ones). */
export const MAX_CACHED_BLURS = 6

export function clampBlur(blur: number): number {
  return Number.isFinite(blur) ? clamp01(blur) : 0
}

/** Blur radius in output frame units, so it looks the same at every output and preview size. */
export function backgroundBlurRadius(blur: number, frameW: number, frameH: number): number {
  return clampBlur(blur) * MAX_BLUR_RATIO * Math.max(0, Math.min(frameW, frameH))
}

export interface BlurPlan {
  /** Size of the copy that gets blurred. */
  width: number;
  height: number;
  /** Box radius in that copy's pixels. */
  radius: number;
}

/** How to blur a photo by `imageRadius` of its own pixels. */
export function planBlur(imageW: number, imageH: number, imageRadius: number): BlurPlan {
  const rounded = 2 ** (Math.round(Math.log2(imageRadius) * RADIUS_STEPS_PER_OCTAVE) / RADIUS_STEPS_PER_OCTAVE)
  const shrink = Math.max(1, rounded / WORK_RADIUS, Math.max(imageW, imageH) / MAX_WORK_SIDE)
  const width = Math.max(1, Math.round(imageW / shrink))
  const height = Math.max(1, Math.round(imageH / shrink))
  return {
    width,
    height,
    radius: Math.round(rounded * (width / imageW)),
  }
}

/** One horizontal or vertical box pass; pixels beyond an edge repeat the edge, so it neither darkens nor fades. */
function boxPass(source: Uint8ClampedArray, target: Uint8ClampedArray, lines: number, length: number, lineStep: number, pixelStep: number, radius: number) {
  const size = (radius * 2) + 1
  for (let line = 0; line < lines; line++) {
    const start = line * lineStep
    for (let channel = 0; channel < 4; channel++) {
      const base = start + channel
      let sum = 0
      for (let i = -radius; i <= radius; i++) {
        sum += source[base + (Math.min(length - 1, Math.max(0, i)) * pixelStep)]
      }
      for (let i = 0; i < length; i++) {
        target[base + (i * pixelStep)] = sum / size
        sum += source[base + (Math.min(length - 1, i + radius + 1) * pixelStep)]
        sum -= source[base + (Math.max(0, i - radius) * pixelStep)]
      }
    }
  }
}

/** Blurred copy of RGBA pixels. */
export function boxBlurPixels(pixels: Uint8ClampedArray, width: number, height: number, radius: number): Uint8ClampedArray {
  const result = new Uint8ClampedArray(pixels)
  if (radius < 1) {
    return result
  }
  const buffer = new Uint8ClampedArray(pixels.length)
  for (let pass = 0; pass < BOX_PASSES; pass++) {
    boxPass(result, buffer, height, width, width * 4, 4, radius)
    boxPass(buffer, result, width, height, 4, width * 4, radius)
  }
  return result
}

function createCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) {
    throw new Error('Canvas 2D context is not available')
  }
  return {
    canvas,
    ctx,
  }
}

function release(canvas: HTMLCanvasElement) {
  // Safari keeps the backing store until the canvas is resized.
  canvas.width = 0
  canvas.height = 0
}

function createBlurredCopy(image: CanvasImageSource, imageW: number, imageH: number, plan: BlurPlan): HTMLCanvasElement {
  // Halve step by step: one big downscale skips pixels and leaves speckles.
  let source: CanvasImageSource = image
  let width = imageW
  let height = imageH
  let previous: HTMLCanvasElement | null = null
  while (true) {
    const nextWidth = Math.max(plan.width, Math.ceil(width / 2))
    const nextHeight = Math.max(plan.height, Math.ceil(height / 2))
    const { canvas, ctx } = createCanvas(nextWidth, nextHeight)
    ctx.drawImage(source, 0, 0, nextWidth, nextHeight)
    if (previous) {
      release(previous)
    }
    if (nextWidth === plan.width && nextHeight === plan.height) {
      if (plan.radius >= 1) {
        const data = ctx.getImageData(0, 0, nextWidth, nextHeight)
        data.data.set(boxBlurPixels(data.data, nextWidth, nextHeight, plan.radius))
        ctx.putImageData(data, 0, 0)
      }
      return canvas
    }
    source = canvas
    previous = canvas
    width = nextWidth
    height = nextHeight
  }
}

const cache = new WeakMap<CanvasImageSource & object, Map<string, HTMLCanvasElement>>()

/** The photo blurred by `imageRadius` of its own pixels, cached per photo so video frames reuse it. */
export function getBlurredImage(image: CanvasImageSource, imageW: number, imageH: number, imageRadius: number): HTMLCanvasElement {
  const plan = planBlur(imageW, imageH, imageRadius)
  const key = `${plan.width}x${plan.height}:${plan.radius}`
  const entries = cache.get(image) ?? new Map<string, HTMLCanvasElement>()
  cache.set(image, entries)
  const cached = entries.get(key)
  if (cached) {
    // Re-insert: the map's order is the eviction order.
    entries.delete(key)
    entries.set(key, cached)
    return cached
  }
  const blurred = createBlurredCopy(image, imageW, imageH, plan)
  entries.set(key, blurred)
  for (const [oldKey, canvas] of entries) {
    if (entries.size <= MAX_CACHED_BLURS) {
      break
    }
    entries.delete(oldKey)
    release(canvas)
  }
  return blurred
}

/** Frees the blurred copies of a photo that is replaced or discarded. */
export function releaseBlurredImages(image: CanvasImageSource) {
  cache.get(image)?.forEach(release)
  cache.delete(image)
}
