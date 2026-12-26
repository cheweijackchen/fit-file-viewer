'use client'

import { useDebouncedValue } from '@mantine/hooks'
import { notifications } from '@mantine/notifications'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { buildFontSampleText } from '@/lib/shareImage/format'
import { renderShareImage } from '@/lib/shareImage/renderers'
import { loadShareFonts, resolveShadowColor, resolveShareColor, resolveShareFonts, resolvePresetColor } from '@/lib/shareImage/resolveStyle'
import type { ShareColor, ShareLabels, ShareRenderData, ShareTemplateId, ShareTextColorId } from '@/lib/shareImage/types'
import type { BackgroundPhoto } from './useBackgroundImage'
import { useSettledPhoto } from './useSettledPhoto'

const TEMPLATE_DEBOUNCE_MS = 250

interface Params {
  data: ShareRenderData | null;
  /** Live selected template (follows the carousel immediately). */
  template: ShareTemplateId | null;
  color: ShareColor;
  textColor: ShareTextColorId;
  labels: ShareLabels;
  /** Background photo of the image; null = transparent. */
  photo: BackgroundPhoto | null;
  /** Title to render (text is debounced by the caller, the switch is not). */
  title: string | null;
  /** Title as the user currently sees it; differs from `title` while typing. */
  liveTitle: string | null;
  createFile: (canvas: HTMLCanvasElement) => Promise<File>;
  setFile: (file: File | null) => void;
}

interface Status {
  data: ShareRenderData | null;
  template: ShareTemplateId | null;
  color: ShareColor;
  textColor: ShareTextColorId;
  labels: ShareLabels;
  photo: BackgroundPhoto | null;
  title: string | null;
  token: number;
  failed: boolean;
}

/**
 * Pre-generates the full-size PNG of the selected template. Fast carousel swipes are debounced so
 * only the template the user stops on is rendered. `preparing` is true whenever the stored file
 * does not match what the user currently sees.
 */
export function useSharePreparation({ data, template, color, textColor, labels, photo, title, liveTitle, createFile, setFile }: Params) {
  const t = useTranslations('fit-file-viewer.share')
  const [debouncedTemplate] = useDebouncedValue(template, TEMPLATE_DEBOUNCE_MS)
  // Dragging the color picker emits a stream of values; only the settled one is rendered full-size.
  const [debouncedColor] = useDebouncedValue(color, TEMPLATE_DEBOUNCE_MS)
  const [debouncedTextColor] = useDebouncedValue(textColor, TEMPLATE_DEBOUNCE_MS)
  // A drag or a slider emits a stream of placements; only the settled one is encoded.
  const settledPhoto = useSettledPhoto(photo, TEMPLATE_DEBOUNCE_MS)
  const [status, setStatus] = useState<Status | null>(null)
  const [retryToken, setRetryToken] = useState(0)
  const renderErrorMessage = t('errors.renderFailed')

  useEffect(() => {
    if (!data || !debouncedTemplate) {
      return
    }
    let cancelled = false
    const current = {
      data,
      template: debouncedTemplate,
      color: debouncedColor,
      textColor: debouncedTextColor,
      labels,
      photo: settledPhoto,
      title,
      token: retryToken 
    }

    async function run(templateId: ShareTemplateId, renderData: ShareRenderData) {
      const fonts = resolveShareFonts()
      await loadShareFonts(fonts, buildFontSampleText([title, ...Object.values(labels)]))
      if (cancelled) {
        return
      }
      const canvas = document.createElement('canvas')
      renderShareImage(canvas, templateId, renderData, {
        trackColor: resolveShareColor(debouncedColor),
        textColor: resolvePresetColor(debouncedTextColor),
        shadowColor: resolveShadowColor(debouncedTextColor),
        fonts,
        labels,
        title,
        backgroundPhoto: settledPhoto,
      })
      const file = await createFile(canvas)
      if (!cancelled) {
        setFile(file)
        setStatus({
          ...current,
          failed: false 
        })
      }
    }

    run(debouncedTemplate, data).catch((error: unknown) => {
      if (cancelled) {
        return
      }
      console.error(error)
      setFile(null)
      setStatus({
        ...current,
        failed: true 
      })
      notifications.show({
        message: renderErrorMessage,
        color: 'red' 
      })
    })

    return () => {
      cancelled = true
    }
  }, [data, debouncedTemplate, debouncedColor, debouncedTextColor, labels, settledPhoto, title, retryToken, createFile, setFile, renderErrorMessage])

  const matches = !!status &&
    status.data === data &&
    status.template === template &&
    status.color === color &&
    status.textColor === textColor &&
    status.labels === labels &&
    status.photo === photo &&
    status.title === liveTitle &&
    status.token === retryToken

  return {
    preparing: !matches,
    failed: matches && status.failed,
    retry: () => setRetryToken(token => token + 1),
  }
}
