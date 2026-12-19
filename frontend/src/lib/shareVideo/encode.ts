import type { VideoContext2D, VideoFrameRenderer, VideoTemplate } from './types'
import { sanitizeFileName } from '../shareImage/sanitizeFileName'

export const SHARE_VIDEO_BITRATE = 8_000_000
const SHARE_VIDEO_CODEC = 'avc'
const SHARE_VIDEO_MIME_TYPE = 'video/mp4'

export interface EncodeShareVideoParams {
  template: VideoTemplate;
  renderer: VideoFrameRenderer;
  /** 0..1, called after each encoded frame. */
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

/** Whether this browser can encode H.264 at the given size and frame rate (WebCodecs). */
export async function canEncodeShareVideo(size: { width: number; height: number; }, fps: number): Promise<boolean> {
  if (typeof VideoEncoder === 'undefined') {
    return false
  }
  try {
    const { canEncodeVideo, Quality } = await import('mediabunny')
    return await canEncodeVideo(SHARE_VIDEO_CODEC, {
      width: size.width,
      height: size.height,
      frameRate: fps,
      quality: new Quality({ bitrate: SHARE_VIDEO_BITRATE }),
    })
  } catch (error) {
    console.warn('Share video encoding capability check failed.', error)
    return false
  }
}

function createCanvas(width: number, height: number): HTMLCanvasElement | OffscreenCanvas {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(width, height)
  }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

/** Encodes every frame of the template into an H.264 MP4, frame by frame (deterministic, not real-time). */
export async function encodeShareVideo({ template, renderer, onProgress, signal }: EncodeShareVideoParams): Promise<Blob> {
  const { Output, Mp4OutputFormat, BufferTarget, CanvasSource, Quality } = await import('mediabunny')
  const { size, fps } = template
  const { durationMs } = renderer

  const canvas = createCanvas(size.width, size.height)
  const ctx = canvas.getContext('2d') as VideoContext2D | null
  if (!ctx) {
    throw new Error('Canvas 2D context is not available')
  }

  const quality = new Quality({ bitrate: SHARE_VIDEO_BITRATE })
  const target = new BufferTarget()
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
    target 
  })
  const source = new CanvasSource(canvas, {
    codec: SHARE_VIDEO_CODEC,
    quality 
  })
  output.addVideoTrack(source, { frameRate: fps })

  const totalFrames = Math.round(durationMs / 1000 * fps) + 1
  try {
    await output.start()
    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }
      renderer.drawFrame(ctx, Math.min(i * 1000 / fps, durationMs))
      await source.add(i / fps, 1 / fps)
      onProgress?.((i + 1) / totalFrames)
    }
    await output.finalize()
  } catch (error) {
    await output.cancel().catch(() => undefined)
    throw error
  }

  const buffer = target.buffer
  if (!buffer) {
    throw new Error('Video encoding produced no data')
  }
  return new Blob([buffer], { type: SHARE_VIDEO_MIME_TYPE })
}

/** `<activity>-<templateId>.mp4`, with characters that are invalid in file names replaced. */
export function getShareVideoFileName(activityName: string | null | undefined, templateId: string): string {
  return `${sanitizeFileName(activityName)}-${templateId}.mp4`
}
