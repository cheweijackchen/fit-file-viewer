import type { ShareVideoCapability, VideoContext2D, VideoFrameRenderer, VideoTemplate } from './types'
import type { VideoSize } from './videoSize'
import { sanitizeFileName } from '../shareImage/sanitizeFileName'

/** Bitrate of a 1080 x 1920 video at 30 fps; other sizes and frame rates are scaled from it. */
export const SHARE_VIDEO_BITRATE = 8_000_000
const BITRATE_REFERENCE_PIXELS = 1080 * 1920
/** Fewer pixels need more bits each to look as good, so the bitrate falls slower than the pixel count. */
const BITRATE_PIXEL_EXPONENT = 0.75
/** Frames closer in time differ less, so twice the frame rate takes well under twice the bits. */
const HIGH_FPS_BITRATE_FACTOR = 1.5
const SHARE_VIDEO_CODEC = 'avc'
const SHARE_VIDEO_MIME_TYPE = 'video/mp4'

export function getShareVideoBitrate({ width, height }: VideoSize, fps: number): number {
  const pixels = ((width * height) / BITRATE_REFERENCE_PIXELS) ** BITRATE_PIXEL_EXPONENT
  return Math.round(SHARE_VIDEO_BITRATE * pixels * (fps > 30 ? HIGH_FPS_BITRATE_FACTOR : 1))
}

export interface EncodeShareVideoParams {
  template: VideoTemplate;
  renderer: VideoFrameRenderer;
  /** 0..1, called after each encoded frame. */
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

/**
 * Whether this environment can encode H.264 at the given size and frame rate (WebCodecs), and if not, why.
 * The secure-context check comes first: WebCodecs is hidden outside secure contexts, which would otherwise
 * be misreported as an outdated browser.
 */
export async function checkShareVideoCapability(size: VideoSize, fps: number): Promise<ShareVideoCapability> {
  if (globalThis.isSecureContext === false) {
    return 'insecure-context'
  }
  if (typeof VideoEncoder === 'undefined') {
    return 'no-webcodecs'
  }
  try {
    const { canEncodeVideo, Quality } = await import('mediabunny')
    const canEncode = await canEncodeVideo(SHARE_VIDEO_CODEC, {
      width: size.width,
      height: size.height,
      frameRate: fps,
      quality: new Quality({ bitrate: getShareVideoBitrate(size, fps) }),
    })
    return canEncode ? 'supported' : 'config-unsupported'
  } catch (error) {
    console.warn('Share video encoding capability check failed.', error)
    return 'config-unsupported'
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

function createDrawingCanvas({ width, height }: VideoSize) {
  const canvas = createCanvas(width, height)
  const ctx = canvas.getContext('2d') as VideoContext2D | null
  if (!ctx) {
    throw new Error('Canvas 2D context is not available')
  }
  return {
    canvas,
    ctx,
  }
}

/** Settles like `work`, but rejects with an AbortError as soon as `signal` aborts (`work` itself is not stopped). */
async function untilAborted(work: Promise<void>, signal: AbortSignal | undefined): Promise<void> {
  if (!signal) {
    return work
  }
  let handleAbort = () => {}
  const aborted = new Promise<never>((_, reject) => {
    handleAbort = () => reject(new DOMException('Aborted', 'AbortError'))
    signal.addEventListener('abort', handleAbort)
  })
  try {
    await Promise.race([work, aborted])
  } finally {
    signal.removeEventListener('abort', handleAbort)
  }
}

/** Encodes every frame of the template into an H.264 MP4, frame by frame (deterministic, not real-time). */
export async function encodeShareVideo({ template, renderer, onProgress, signal }: EncodeShareVideoParams): Promise<Blob> {
  const { Output, Mp4OutputFormat, BufferTarget, CanvasSource, Quality } = await import('mediabunny')
  const { size, fps } = template
  const { durationMs } = renderer

  const outputSize = template.outputSize ?? size
  const { canvas, ctx } = createDrawingCanvas(outputSize)
  // A smaller output is the full-size frame scaled down, so its picture is exactly the same.
  const scaled = outputSize.width !== size.width || outputSize.height !== size.height
  const frame = scaled ? createDrawingCanvas(size) : {
    canvas,
    ctx,
  }

  const quality = new Quality({ bitrate: getShareVideoBitrate(outputSize, fps) })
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
      const frameMs = Math.min(i * 1000 / fps, durationMs)
      if (renderer.prepareFrame) {
        // The first one may wait long for a map.
        await untilAborted(renderer.prepareFrame(frameMs), signal)
      }
      if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
      }
      renderer.drawFrame(frame.ctx, frameMs)
      if (scaled) {
        ctx.drawImage(frame.canvas, 0, 0, outputSize.width, outputSize.height)
      }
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

/** `<activity>-<templateId>[-<spec>].mp4`, with characters that are invalid in file names replaced. */
export function getShareVideoFileName(activityName: string | null | undefined, templateId: string, spec?: string): string {
  return `${sanitizeFileName(activityName)}-${templateId}${spec ? `-${spec}` : ''}.mp4`
}
