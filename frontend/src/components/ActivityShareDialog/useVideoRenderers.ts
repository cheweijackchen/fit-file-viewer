'use client'

import { useDebouncedValue } from '@mantine/hooks'
import { useEffect, useMemo } from 'react'
import { resolvePresetColor, resolveShareColor } from '@/lib/shareImage/resolveStyle'
import type { ShareColor, ShareLabels, ShareRenderData, ShareTextColorId } from '@/lib/shareImage/types'
import { resolveVideoStyle } from '@/lib/shareVideo/resolveVideoStyle'
import { limitStatKeys } from '@/lib/shareVideo/statSelection'
import { resolveStatsOffset, resolveStatsPlacementChoice, type StatsPlacementChoice } from '@/lib/shareVideo/statsPosition'
import { VIDEO_TEMPLATES } from '@/lib/shareVideo/templates'
import type {
  FlyoverCameraDistance,
  ShareStatKey,
  ShareVideoTemplateId,
  StatsOffset,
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
  /** Chosen stats placement per template; templates fall back to their default for a missing / invalid one. */
  statsPlacements: Partial<Record<ShareVideoTemplateId, StatsPlacementChoice>>;
  /** Chosen stats offset per template (kept apart from the placement: it changes far more often). */
  statsOffsets: Partial<Record<ShareVideoTemplateId, StatsOffset>>;
  /** Renderers are created only once the fonts are loaded (null before that). */
  fontsKey: string | null;
  /** Called when part of a map template's map could not be loaded. Keep it stable: a new one rebuilds the renderers. */
  onMapError?: () => void;
}

/** One renderer per available template, recreated only when an input changes; plus how far each template's stats can be moved. */
export function useVideoRenderers({ templateIds, data, labels, color, textColor, title, background, statKeys, durations, trackPosition, cameraDistance, statsPlacements, statsOffsets, fontsKey, onMapError }: Params) {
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
    onBaseMapError: onMapError,
  }), [trackColor, textColorId, labels, title, background, statKeys, trackPosition, cameraDistance, onMapError])

  // Not a function of the offset: the bounds are what the offset is limited to. `fontsKey`: text measures differ once fonts load.
  const statsBounds = useMemo<Partial<Record<ShareVideoTemplateId, StatsOffsetBounds>> | null>(() => {
    if (fontsKey === null) {
      return null
    }
    const bounds: Partial<Record<ShareVideoTemplateId, StatsOffsetBounds>> = {}
    for (const id of templateIds) {
      const { statsLayouts, statsOffsetBounds } = VIDEO_TEMPLATES[id]
      if (!statsLayouts || !statsOffsetBounds) {
        continue
      }
      const placement = resolveStatsPlacementChoice(statsLayouts, statsPlacements[id])
      bounds[id] = statsOffsetBounds(data, {
        ...baseOptions,
        durationMs: durations[id],
        statsArrangement: placement.arrangement,
        statsPosition: placement.position,
      })
    }
    return bounds
  }, [templateIds, statsPlacements, data, baseOptions, durations, fontsKey])

  const renderers = useMemo<Partial<Record<ShareVideoTemplateId, VideoFrameRenderer>> | null>(() => {
    if (fontsKey === null) {
      return null
    }
    const options = baseOptions
    const renderers: Partial<Record<ShareVideoTemplateId, VideoFrameRenderer>> = {}
    for (const id of templateIds) {
      const { statsLayouts } = VIDEO_TEMPLATES[id]
      const placement = statsLayouts ? resolveStatsPlacementChoice(statsLayouts, statsPlacements[id]) : undefined
      renderers[id] = VIDEO_TEMPLATES[id].createRenderer(data, {
        ...options,
        statKeys: limitStatKeys(statKeys, VIDEO_TEMPLATES[id].maxStats),
        durationMs: durations[id],
        statsArrangement: placement?.arrangement,
        statsPosition: placement?.position,
        statsOffset: placement ? resolveStatsOffset(statsOffsets[id]) : undefined,
      })
    }
    return renderers
    // `fontsKey` is part of the deps on purpose: loaded fonts need a redraw.
  }, [templateIds, data, baseOptions, statKeys, durations, statsPlacements, statsOffsets, fontsKey])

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
