'use client'

import { useEffect, useRef } from 'react'
import { computeCoverRect, DEFAULT_BACKGROUND_TRANSFORM } from '@/lib/shareVideo/background'

/** Canvas pixels of the square; shown at half that size. */
const SIZE = 80

interface Props {
  image: ImageBitmap;
}

/** Square crop of the chosen photo. */
export function PhotoThumbnail({ image }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) {
      return
    }
    const rect = computeCoverRect(image.width, image.height, SIZE, SIZE, DEFAULT_BACKGROUND_TRANSFORM)
    ctx.drawImage(image, rect.x, rect.y, rect.width, rect.height)
  }, [image])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      width={SIZE}
      height={SIZE}
      className="size-10 shrink-0 rounded-(--mantine-radius-sm)"
    />
  )
}
