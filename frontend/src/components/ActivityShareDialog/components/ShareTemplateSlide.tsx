'use client'

import { useDebouncedValue } from '@mantine/hooks'
import { useEffect, useRef } from 'react'
import { buildFontSampleText } from '@/lib/shareImage/format'
import { renderShareImage } from '@/lib/shareImage/renderers'
import { loadShareFonts, resolvePresetColor, resolveShadowColor, resolveShareColor, resolveShareFonts } from '@/lib/shareImage/resolveStyle'
import type { ShareColor, ShareLabels, ShareRenderData, ShareTemplateId, ShareTextColorId } from '@/lib/shareImage/types'
import { type PreviewBackdrop, SharePreview } from './SharePreview'

const PREVIEW_SCALE = 0.5
// Dragging the color picker emits a stream of values; the previews redraw only for the settled one.
const PREVIEW_COLOR_DEBOUNCE_MS = 60

interface Props {
  templateId: ShareTemplateId;
  data: ShareRenderData;
  color: ShareColor;
  textColor: ShareTextColorId;
  labels: ShareLabels;
  title: string | null;
  backdrop: PreviewBackdrop;
}

/** One carousel card: draws its template at reduced resolution. */
export function ShareTemplateSlide({ templateId, data, color, textColor, labels, title, backdrop }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [previewColor] = useDebouncedValue(color, PREVIEW_COLOR_DEBOUNCE_MS)
  const [previewTextColor] = useDebouncedValue(textColor, PREVIEW_COLOR_DEBOUNCE_MS)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    let cancelled = false
    const fonts = resolveShareFonts()
    loadShareFonts(fonts, buildFontSampleText([title, ...Object.values(labels)]))
      .then(() => {
        if (!cancelled) {
          renderShareImage(canvas, templateId, data, {
            trackColor: resolveShareColor(previewColor),
            textColor: resolvePresetColor(previewTextColor),
            shadowColor: resolveShadowColor(previewTextColor),
            fonts,
            labels,
            title 
          }, PREVIEW_SCALE)
        }
      })
      .catch((error: unknown) => {
        console.error(error)
      })
    return () => {
      cancelled = true
    }
  }, [templateId, data, previewColor, previewTextColor, labels, title])

  return (
    <SharePreview
      canvasRef={canvasRef}
      backdrop={backdrop}
    />
  )
}
