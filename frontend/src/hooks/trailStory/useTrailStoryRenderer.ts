'use client'

import { useDebouncedValue } from '@mantine/hooks'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { resolveShareColor, resolvePresetColor } from '@/lib/shareImage/resolveStyle'
import type { ShareLabels } from '@/lib/shareImage/types'
import { getStandardStyle } from '@/lib/shareVideo/flyover/flyoverBaseMap'
import { resolveVideoStyle } from '@/lib/shareVideo/resolveVideoStyle'
import { limitStatKeys } from '@/lib/shareVideo/statSelection'
import { resolveStatsPlacement, STATS_LAYOUTS } from '@/lib/shareVideo/statsPosition'
import { VIDEO_TEMPLATES } from '@/lib/shareVideo/templates'
import type { MapLabelLanguage, VideoFrameRenderer, VideoTemplate } from '@/lib/shareVideo/types'
import { FRAME_SIZES, getOutputSize } from '@/lib/shareVideo/videoSize'
import { createIdleStageRenderer } from '@/lib/trailStory/idleStageRenderer'
import {
  MARKER_SCALES,
  resolvePartSeconds,
  resolveTerrainExaggeration,
  resolveTrailFonts,
  resolveTrailStatKeys,
  resolveTrailTemplateId,
  resolveTrailTravelPacing,
  TRACK_WIDTH_SCALES,
} from '@/lib/trailStory/settings'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { useTrailStoryFontsReady } from './useTrailStoryFontsReady'

/** Typing and slider drags rebuild the renderer only once they settle. */
export const RENDERER_DEBOUNCE_MS = 200

/**
 * The template and renderer for the current route and settings. Both are null without a route (the renderer also
 * until the fonts are loaded), where `idleRenderer` draws the preview instead. Call it once, at page level, and hand
 * the result to the player and export hooks.
 */
export function useTrailStoryRenderer(labels: ShareLabels, labelLanguage: MapLabelLanguage = 'en') {
  const input = useTrailStoryStore(useShallow(s => ({
    route: s.route,
    durationMs: s.durationMs,
    timelineParts: s.timelineParts,
    travelPacing: s.travelPacing,
    templateId: s.templateId,
    trackColor: s.trackColor,
    trackWidthLevel: s.trackWidthLevel,
    showRemainingRoute: s.showRemainingRoute,
    markerStyle: s.markerStyle,
    markerSizeLevel: s.markerSizeLevel,
    fontFamily: s.fontFamily,
    showTitle: s.showTitle,
    title: s.title,
    statKeys: s.statKeys,
    statsArrangement: s.statsArrangement,
    statsPosition: s.statsPosition,
    cameraMode: s.cameraMode,
    cameraDistance: s.cameraDistance,
    cameraPitchDeg: s.cameraPitchDeg,
    aspect: s.aspect,
    quality: s.quality,
    fps: s.fps,
    baseMap: s.baseMap,
    terrainEnabled: s.terrainEnabled,
    terrainExaggeration: s.terrainExaggeration,
    peakLabels: s.peakLabels,
    placeNames: s.placeNames,
    contourLines: s.contourLines,
  })))
  const [settled] = useDebouncedValue(input, RENDERER_DEBOUNCE_MS)
  // Picking a route or a frame shape applies at once (the preview frame follows it); only later tweaks wait.
  const current = settled.route === input.route && settled.aspect === input.aspect ? settled : input
  const data = current.route?.data ?? null
  const terrainExaggeration = resolveTerrainExaggeration(current)

  // Belongs to the basemap and route it happened on: changing either drops it.
  const [failure, setFailure] = useState(false)
  const [failureBaseMap, setFailureBaseMap] = useState(current.baseMap)
  const [failureData, setFailureData] = useState(data)
  if (failureBaseMap !== current.baseMap || failureData !== data) {
    setFailureBaseMap(current.baseMap)
    setFailureData(data)
    setFailure(false)
  }
  const handleBaseMapError = useCallback(() => setFailure(true), [])
  // Likewise belongs to the route and the names / contour switches it happened with.
  const overlays = `${current.peakLabels}|${current.placeNames}|${current.contourLines}`
  const [overlayFailure, setOverlayFailure] = useState(false)
  const [failureOverlays, setFailureOverlays] = useState(overlays)
  const [overlayFailureData, setOverlayFailureData] = useState(data)
  if (failureOverlays !== overlays || overlayFailureData !== data) {
    setFailureOverlays(overlays)
    setOverlayFailureData(data)
    setOverlayFailure(false)
  }
  const handleOverlayError = useCallback(() => setOverlayFailure(true), [])

  // By value, so a caller that builds the labels on every render does not rebuild the renderer.
  const labelsKey = JSON.stringify(labels)
  const stableLabels = useMemo(() => JSON.parse(labelsKey) as ShareLabels, [labelsKey])

  const fonts = useMemo(() => {
    if (!data) {
      return null
    }
    const base = resolveVideoStyle().fonts
    const mono = getComputedStyle(document.body).getPropertyValue('--font-jetbrains-mono').trim()
    return resolveTrailFonts(current.fontFamily, base, mono)
  }, [data, current.fontFamily])

  const title = current.showTitle ? current.title.trim() || null : null
  const sampleText = `${title ?? ''}${Object.values(stableLabels).join('')}`
  const { key: fontsKey, pending: fontsPending } = useTrailStoryFontsReady(fonts, sampleText)

  const templateId = data ? resolveTrailTemplateId(current.templateId, data) : null
  const template = useMemo<VideoTemplate | null>(() => (
    templateId
      ? {
        ...VIDEO_TEMPLATES[templateId],
        size: FRAME_SIZES[current.aspect],
        outputSize: getOutputSize(current.aspect, current.quality),
        fps: current.fps,
      }
      : null
  ), [templateId, current.aspect, current.quality, current.fps])

  const renderer = useMemo<VideoFrameRenderer | null>(() => {
    if (!data || !template || !fonts || fontsKey === null) {
      return null
    }
    const placement = resolveStatsPlacement(STATS_LAYOUTS, current.statsArrangement, current.statsPosition)
    return template.createRenderer(data, {
      ...resolveVideoStyle(),
      frameSize: template.size,
      fonts,
      trackColor: resolveShareColor(current.trackColor),
      textColor: resolvePresetColor('white'),
      labels: stableLabels,
      title,
      background: { kind: 'dark' },
      statKeys: limitStatKeys(resolveTrailStatKeys(current.statKeys, data), template.maxStats),
      durationMs: current.durationMs,
      flyoverParts: resolvePartSeconds(current.timelineParts),
      travelPacing: resolveTrailTravelPacing(current.travelPacing, data),
      statsArrangement: placement.arrangement,
      statsPosition: placement.position,
      cameraMode: current.cameraMode,
      baseMap: current.baseMap,
      terrainExaggeration,
      onBaseMapError: handleBaseMapError,
      peakLabels: current.peakLabels,
      placeNames: current.placeNames,
      contourLines: current.contourLines,
      labelLanguage,
      onOverlayError: handleOverlayError,
      cameraDistance: current.cameraDistance,
      cameraPitchDeg: current.cameraPitchDeg,
      trackWidthScale: TRACK_WIDTH_SCALES[current.trackWidthLevel],
      showRemainingRoute: current.showRemainingRoute,
      markerStyle: current.markerStyle,
      markerScale: MARKER_SCALES[current.markerSizeLevel],
      // Read once: later changes are applied in place (`setCameraViews`), never by rebuilding the renderer.
      cameraViews: useTrailStoryStore.getState().cameraViews,
    })
    // `fontsKey` is a dependency on purpose: newly loaded fonts need new text measurements.
  }, [
    data, template, fonts, fontsKey, stableLabels, title,
    current.trackColor, current.statKeys, current.durationMs, current.timelineParts, current.travelPacing, current.statsArrangement, current.statsPosition,
    current.cameraMode, current.cameraDistance, current.cameraPitchDeg, current.trackWidthLevel, current.showRemainingRoute,
    current.markerStyle, current.markerSizeLevel, current.baseMap, terrainExaggeration, handleBaseMapError,
    current.peakLabels, current.placeNames, current.contourLines, labelLanguage, handleOverlayError,
  ])

  // A renderer may hold a WebGL map (pooled per route, so a quick rebuild reuses it).
  useEffect(() => () => {
    renderer?.dispose?.()
  }, [renderer])

  const idleRenderer = useMemo(() => (
    data
      ? null
      : createIdleStageRenderer({
        baseMap: current.baseMap,
        terrainExaggeration,
        contourLines: current.contourLines,
        onBaseMapError: handleBaseMapError,
        onOverlayError: handleOverlayError,
      })
  ), [data, current.baseMap, terrainExaggeration, current.contourLines, handleBaseMapError, handleOverlayError])

  useEffect(() => () => {
    idleRenderer?.dispose()
  }, [idleRenderer])

  return {
    data,
    template,
    renderer,
    idleRenderer,
    /** Part of the chosen basemap could not be loaded. */
    baseMapFailed: failure,
    /** Names or contour lines could not be loaded. */
    overlayFailed: overlayFailure,
    /** The basemap on screen: imagery stays when the standard map's style cannot be had. */
    shownBaseMap: failure && !getStandardStyle() ? 'satellite' as const : current.baseMap,
    /**
     * True while a change or its fonts have not reached the renderer yet; keep "make video" disabled meanwhile,
     * because the rebuild would abort the encode.
     */
    isPending: fontsPending || (current !== input && Object.entries(input).some(([key, value]) => current[key as keyof typeof input] !== value)),
  }
}
