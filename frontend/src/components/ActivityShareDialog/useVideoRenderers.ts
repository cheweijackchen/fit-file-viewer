'use client'

import { useDebouncedValue } from '@mantine/hooks'
import { useEffect, useMemo } from 'react'
import { resolvePresetColor, resolveShareColor } from '@/lib/shareImage/resolveStyle'
import type { ShareColor, ShareLabels, ShareRenderData, ShareTextColorId } from '@/lib/shareImage/types'
import { resolveVideoStyle } from '@/lib/shareVideo/resolveVideoStyle'
import { resolveStatsChoice, type StatsChoice } from '@/lib/shareVideo/statsPosition'
import { VIDEO_TEMPLATES } from '@/lib/shareVideo/templates'
import type {
  FlyoverCameraDistance,
  ShareStatKey,
  ShareVideoTemplateId,
  StatsArrangement,
  StatsPosition,
  VideoBackground,
  StatsOffsetBounds,
  VideoFrameRenderer,
  VideoTrackPosition,
} from '@/lib/shareVideo/types'

// Dragging the color picker emits a stream of values; renderers are rebuilt for the settled one.
const COLOR_DEBOUNCE_MS = 60

interface Params {
  templateIds: ShareVideoTemplateId[];
  data: ShareRenderData;
  labels: ShareLabels;
  color: ShareColor;
  textColor: ShareTextColorId;
  title: string | null;
  background: VideoBackground;
  statKeys: ShareStatKey[];
  /** Chosen length per template (ms). */
  durations: Record<ShareVideoTemplateId, number>;
  trackPosition: VideoTrackPosition;
  cameraDistance: FlyoverCameraDistance;
  /** Chosen stats position and offset per template; templates fall back to their default for a missing / invalid one. */
  statsChoices: Partial<Record<ShareVideoTemplateId, StatsChoice>>;
  /** Renderers are created only once the fonts are loaded (null before that). */
  fontsKey: string | null;
}

/** The placement part of the stats choices ("arrangement/position" per template), unchanged while only the offset moves. */
function placementKey(templateIds: ShareVideoTemplateId[], statsChoices: Partial<Record<ShareVideoTemplateId, StatsChoice>>): string {
  return templateIds.map((id) => {
    const { statsLayouts } = VIDEO_TEMPLATES[id]
    const stats = statsLayouts ? resolveStatsChoice(statsLayouts, statsChoices[id]) : undefined
    return stats ? `${id}:${stats.arrangement}/${stats.position}` : ''
  }).join('|')
}

/** One renderer per available template, recreated only when an input changes; plus how far each template's stats can be moved. */
export function useVideoRenderers({ templateIds, data, labels, color, textColor, title, background, statKeys, durations, trackPosition, cameraDistance, statsChoices, fontsKey }: Params) {
  const [trackColor] = useDebouncedValue(color, COLOR_DEBOUNCE_MS)
  const [textColorId] = useDebouncedValue(textColor, COLOR_DEBOUNCE_MS)

  const baseOptions = useMemo(() => ({
    ...resolveVideoStyle(),
    trackColor: resolveShareColor(trackColor),
    textColor: resolvePresetColor(textColorId),
    labels,
    title,
    background,
    statKeys,
    trackPosition,
    cameraDistance,
  }), [trackColor, textColorId, labels, title, background, statKeys, trackPosition, cameraDistance])

  // Not a function of the offset: the bounds are what the offset is limited to. `fontsKey`: text measures differ once fonts load.
  const placements = placementKey(templateIds, statsChoices)
  const statsBounds = useMemo<Partial<Record<ShareVideoTemplateId, StatsOffsetBounds>> | null>(() => {
    if (fontsKey === null) {
      return null
    }
    const bounds: Partial<Record<ShareVideoTemplateId, StatsOffsetBounds>> = {}
    for (const entry of placements.split('|')) {
      const [id, placement] = entry.split(':') as [ShareVideoTemplateId, string | undefined]
      const template = id ? VIDEO_TEMPLATES[id] : undefined
      if (!template?.statsOffsetBounds || !placement) {
        continue
      }
      const [arrangement, position] = placement.split('/') as [StatsArrangement, StatsPosition]
      bounds[id] = template.statsOffsetBounds(data, {
        ...baseOptions,
        durationMs: durations[id],
        statsArrangement: arrangement,
        statsPosition: position,
      })
    }
    return bounds
  }, [placements, data, baseOptions, durations, fontsKey])

  const renderers = useMemo<Partial<Record<ShareVideoTemplateId, VideoFrameRenderer>> | null>(() => {
    if (fontsKey === null) {
      return null
    }
    const options = baseOptions
    const renderers: Partial<Record<ShareVideoTemplateId, VideoFrameRenderer>> = {}
    for (const id of templateIds) {
      const { statsLayouts } = VIDEO_TEMPLATES[id]
      const stats = statsLayouts ? resolveStatsChoice(statsLayouts, statsChoices[id]) : undefined
      renderers[id] = VIDEO_TEMPLATES[id].createRenderer(data, {
        ...options,
        durationMs: durations[id],
        statsArrangement: stats?.arrangement,
        statsPosition: stats?.position,
        statsOffset: stats?.offset,
      })
    }
    return renderers
    // `fontsKey` is part of the deps on purpose: loaded fonts need a redraw.
  }, [templateIds, data, baseOptions, durations, statsChoices, fontsKey])

  // Renderers may hold heavy resources (a WebGL map); release them once replaced or on unmount.
  useEffect(() => () => {
    for (const renderer of Object.values(renderers ?? {})) {
      renderer.dispose?.()
    }
  }, [renderers])

  return {
    renderers,
    statsBounds 
  }
}
