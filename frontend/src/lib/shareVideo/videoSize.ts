/**
 * Frame shapes and output resolutions of the videos. Every layout is drawn in logical units with a short side of 1080;
 * a lower resolution is the same picture scaled down, so nothing in it depends on the output size.
 */
export const VIDEO_ASPECTS = ['9:16', '1:1', '16:9'] as const
export type VideoAspect = typeof VIDEO_ASPECTS[number]

export const VIDEO_QUALITIES = ['1080p', '720p'] as const
export type VideoQuality = typeof VIDEO_QUALITIES[number]

export interface VideoSize {
  width: number;
  height: number;
}

/** Logical size of every frame shape. */
export const FRAME_SIZES: Record<VideoAspect, VideoSize> = {
  '9:16': {
    width: 1080,
    height: 1920,
  },
  '1:1': {
    width: 1080,
    height: 1080,
  },
  '16:9': {
    width: 1920,
    height: 1080,
  },
}

const SHORT_SIDES: Record<VideoQuality, number> = {
  '1080p': 1080,
  '720p': 720,
}

/** H.264 needs even dimensions. */
const toEven = (value: number) => 2 * Math.round(value / 2)

/** Pixel size of the encoded video. */
export function getOutputSize(aspect: VideoAspect, quality: VideoQuality): VideoSize {
  const frame = FRAME_SIZES[aspect]
  const scale = SHORT_SIDES[quality] / Math.min(frame.width, frame.height)
  return {
    width: toEven(frame.width * scale),
    height: toEven(frame.height * scale),
  }
}

/** Taller than wide: the phone layout the overlays were first designed for. */
export function isPortrait({ width, height }: VideoSize): boolean {
  return height > width
}

/**
 * Video units per design unit, for a layout designed on a frame whose short side is `designShortSide`. Text and
 * spacing of every overlay follow it.
 */
export function frameUnit({ width, height }: VideoSize, designShortSide: number): number {
  return Math.min(width, height) / designShortSide
}
