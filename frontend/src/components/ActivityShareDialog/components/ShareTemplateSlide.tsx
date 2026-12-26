'use client'

import { useDebouncedValue } from '@mantine/hooks'
import { type ComponentProps, useEffect, useRef } from 'react'
import { buildFontSampleText } from '@/lib/shareImage/format'
import { renderShareImage } from '@/lib/shareImage/renderers'
import { loadShareFonts, resolvePresetColor, resolveShadowColor, resolveShareColor, resolveShareFonts } from '@/lib/shareImage/resolveStyle'
import type { ShareColor, ShareLabels, ShareRenderData, ShareTemplateId, ShareTextColorId } from '@/lib/shareImage/types'
import { type PreviewBackdrop, type PreviewSurface, SharePreview } from './SharePreview'
import type { BackgroundPhoto } from '../useBackgroundImage'
import { useSettledPhoto } from '../useSettledPhoto'

const PREVIEW_SCALE = 0.5
// Dragging the color picker emits a stream of values; the previews redraw only for the settled one.
const PREVIEW_COLOR_DEBOUNCE_MS = 60
// Only the selected card follows a photo drag live; the others redraw once it settles.
const NEIGHBOUR_PHOTO_DEBOUNCE_MS = 200

interface Props {
  templateId: ShareTemplateId;
  data: ShareRenderData;
  color: ShareColor;
  textColor: ShareTextColorId;
  labels: ShareLabels;
  title: string | null;
  backdrop: PreviewBackdrop;
  photo: BackgroundPhoto | null;
  selected: boolean;
  onPan?: ComponentProps<typeof SharePreview>['onPan'];
  onZoom?: ComponentProps<typeof SharePreview>['onZoom'];
}

/** One carousel card: draws its template at reduced resolution. */
export function ShareTemplateSlide({ templateId, data, color, textColor, labels, title, backdrop, photo, selected, onPan, onZoom }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // 透明棋盤格依文字色：白字用黑＋灰、黑字用白＋灰
  const surface: PreviewSurface = backdrop === 'checker' && textColor === 'white' ? 'checkerDark' : backdrop
  const [previewColor] = useDebouncedValue(color, PREVIEW_COLOR_DEBOUNCE_MS)
  const [previewTextColor] = useDebouncedValue(textColor, PREVIEW_COLOR_DEBOUNCE_MS)

  const settledPhoto = useSettledPhoto(photo, NEIGHBOUR_PHOTO_DEBOUNCE_MS)
  const shownPhoto = selected ? photo : settledPhoto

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
            title,
            backgroundPhoto: shownPhoto,
          }, PREVIEW_SCALE)
        }
      })
      .catch((error: unknown) => {
        console.error(error)
      })
    return () => {
      cancelled = true
    }
  }, [templateId, data, previewColor, previewTextColor, labels, title, shownPhoto])

  return (
    <SharePreview
      canvasRef={canvasRef}
      backdrop={surface}
      onPan={onPan}
      onZoom={onZoom}
    />
  )
}
