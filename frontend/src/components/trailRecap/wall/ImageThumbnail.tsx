'use client'

import clsx from 'clsx'
import { useEffect, useRef } from 'react'
import previewClasses from '@/components/ActivityShareDialog/components/SharePreview.module.scss'
import { renderShareImage } from '@/lib/shareImage/renderers'
import { resolvePresetColor, resolveShadowColor, resolveShareColor, resolveShareFonts } from '@/lib/shareImage/resolveStyle'
import type { ShareColor, ShareLabels, ShareRenderData, ShareTemplateId, ShareTextColorId } from '@/lib/shareImage/types'

const THUMBNAIL_SCALE = 0.4

interface Props {
  templateId: ShareTemplateId;
  data: ShareRenderData;
  labels: ShareLabels;
  color: ShareColor;
  textColor: ShareTextColorId;
  title: string | null;
}

/** An image template drawn small. Mount it only once the fonts are loaded. */
export function ImageThumbnail({ templateId, data, labels, color, textColor, title }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    try {
      renderShareImage(canvas, templateId, data, {
        trackColor: resolveShareColor(color),
        textColor: resolvePresetColor(textColor),
        shadowColor: resolveShadowColor(textColor),
        fonts: resolveShareFonts(),
        labels,
        title,
      }, THUMBNAIL_SCALE)
    } catch (error) {
      console.error(`Thumbnail of "${templateId}" could not be drawn`, error)
    }
  }, [templateId, data, labels, color, textColor, title])

  // The checkerboard stands for the transparent background and keeps the text readable.
  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={clsx('block size-full', textColor === 'white' ? previewClasses.checkerDark : previewClasses.checker)}
    />
  )
}
