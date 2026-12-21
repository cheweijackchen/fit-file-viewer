'use client'

import { useEffect, useRef } from 'react'
import type { VideoFrameRenderer, VideoTemplate } from '@/lib/shareVideo/types'

const THUMBNAIL_SCALE = 0.5

interface Props {
  template: VideoTemplate;
  renderer: VideoFrameRenderer | null;
}

/** Carousel card of a video template: the finished state (last frame) at reduced resolution. */
export function VideoTemplateSlide({ template, renderer }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || !renderer) {
      return
    }
    canvas.width = Math.round(template.size.width * THUMBNAIL_SCALE)
    canvas.height = Math.round(template.size.height * THUMBNAIL_SCALE)
    function draw() {
      ctx!.save()
      ctx!.scale(THUMBNAIL_SCALE, THUMBNAIL_SCALE)
      if (renderer!.drawThumbnail) {
        renderer!.drawThumbnail(ctx!)
      } else {
        renderer!.drawFrame(ctx!, renderer!.durationMs)
      }
      ctx!.restore()
    }
    draw()

    // Some thumbnails get richer once their resources (e.g. map tiles) arrive; redraw then.
    let cancelled = false
    renderer.loadThumbnail?.()
      .then(() => {
        if (!cancelled) {
          draw()
        }
      })
      .catch((error: unknown) => {
        console.warn(`Thumbnail of "${template.id}" could not be loaded, keeping the simple one.`, error)
      })
    return () => {
      cancelled = true
    }
  }, [template, renderer])

  return (
    <div className="size-full overflow-hidden rounded-(--mantine-radius-md) bg-(--mantine-color-dark-8)">
      <canvas
        ref={canvasRef}
        className="size-full"
      />
    </div>
  )
}
