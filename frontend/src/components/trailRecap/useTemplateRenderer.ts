'use client'

import { useMemo } from 'react'
import type { BackgroundPhoto } from '@/components/ActivityShareDialog/useBackgroundImage'
import { useVideoRenderers } from '@/components/ActivityShareDialog/useVideoRenderers'
import type { ShareLabels, ShareRenderData } from '@/lib/shareImage/types'
import type { ShareVideoTemplateId } from '@/lib/shareVideo/types'
import { resolveVideoBackground } from '@/lib/trailRecap/look'
import { getTemplateKind, resolveDurationMs, resolveVideoTextColor } from '@/lib/trailRecap/templates'
import type { TrailRecapSettings } from '@/store/trailRecap/trailRecapSlice'

interface Params {
  /** Null while an image template is shown. */
  templateId: ShareVideoTemplateId | null;
  data: ShareRenderData;
  labels: ShareLabels;
  settings: TrailRecapSettings;
  photo: BackgroundPhoto | null;
  title: string | null;
  fontsKey: string | null;
  /** Keep it stable: a new one rebuilds the renderer. */
  onMapError?: () => void;
}

/** The renderer of one video template with Trail Recap's settings. */
export function useTemplateRenderer({ templateId, data, labels, settings, photo, title, fontsKey, onMapError }: Params) {
  const { color, textColor, videoBackground, statKeys, durations, trackPosition, cameraDistance, statsPlacements, statsOffsets } = settings
  const templateIds = useMemo(() => (templateId ? [templateId] : []), [templateId])
  const durationMs = templateId ? resolveDurationMs(templateId, data, durations[templateId]) : 0
  const ownDurations = useMemo(
    () => (templateId ? { [templateId]: durationMs } : {}) as Record<ShareVideoTemplateId, number>,
    [templateId, durationMs],
  )
  // Map templates draw no background: a moving photo must not rebuild them.
  const usedPhoto = videoBackground === 'image' && templateId && getTemplateKind(templateId) === 'video' ? photo : null
  const background = useMemo(() => resolveVideoBackground(videoBackground, usedPhoto), [videoBackground, usedPhoto])
  const { renderers, statsBounds } = useVideoRenderers({
    templateIds,
    data,
    labels,
    color,
    textColor: resolveVideoTextColor(videoBackground, textColor),
    title,
    background,
    statKeys,
    durations: ownDurations,
    trackPosition,
    cameraDistance,
    statsPlacements,
    statsOffsets,
    fontsKey,
    onMapError,
  })

  return {
    renderer: (templateId && renderers?.[templateId]) ?? null,
    statsBounds: (templateId && statsBounds?.[templateId]) ?? null,
    durationMs,
  }
}
