'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { BackgroundPhoto } from '@/components/ActivityShareDialog/useBackgroundImage'
import { useShareExport } from '@/components/ActivityShareDialog/useShareExport'
import { useVideoCapability } from '@/components/ActivityShareDialog/useVideoCapability'
import { useVideoExport } from '@/components/ActivityShareDialog/useVideoExport'
import type { ShareLabels, ShareRenderData } from '@/lib/shareImage/types'
import { DEFAULT_RELEASE_GRACE_MS } from '@/lib/shareVideo/flyover/flyoverMapPool'
import { createPlayhead } from '@/lib/shareVideo/playhead'
import { VIDEO_TEMPLATES } from '@/lib/shareVideo/templates'
import type { ShareVideoTemplateId, VideoFrameRenderer } from '@/lib/shareVideo/types'
import type { TrailRecapSettings } from '@/store/trailRecap/trailRecapSlice'
import { useTrailRecapActions } from '@/store/trailRecap/useTrailRecapStore'
import { useTemplateRenderer } from '../useTemplateRenderer'

const VIDEO_MIME_TYPE = 'video/mp4'
/** Long enough for the shared map to be released; a renderer built sooner would get the broken one back. */
const RETRY_PAUSE_MS = DEFAULT_RELEASE_GRACE_MS + 100

interface Params {
  /** Null while an image template is shown. */
  templateId: ShareVideoTemplateId | null;
  data: ShareRenderData;
  labels: ShareLabels;
  settings: TrailRecapSettings;
  photo: BackgroundPhoto | null;
  title: string | null;
  liveTitle: string | null;
  fontsKey: string | null;
  /** The fonts of the current text are still loading; the renderer is rebuilt once they are in. */
  fontsPending: boolean;
  /** Plays the preview without pressing play. */
  autoPlay: boolean;
}

/** Preview position, renderer and export of the shown video template. Any change of its look drops a finished video. */
export function useVideoOutput({ templateId, data, labels, settings, photo, title, liveTitle, fontsKey, fontsPending, autoPlay }: Params) {
  const template = templateId ? VIDEO_TEMPLATES[templateId] : null
  const { setMaking } = useTrailRecapActions()

  const [attempt, setAttempt] = useState(0)
  const [retrying, setRetrying] = useState(false)
  const [mapIssue, setMapIssue] = useState<{ templateId: ShareVideoTemplateId | null; attempt: number; } | null>(null)
  // A new callback (another template, a retry) also rebuilds the renderer.
  const handleMapError = useCallback(() => {
    setMapIssue(current => (current?.templateId === templateId && current.attempt === attempt
      ? current
      : {
        templateId,
        attempt,
      }))
  }, [templateId, attempt])

  useEffect(() => {
    if (!retrying) {
      return
    }
    const timer = setTimeout(() => {
      setAttempt(current => current + 1)
      setRetrying(false)
    }, RETRY_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [retrying])

  const { renderer, statsBounds, durationMs } = useTemplateRenderer({
    templateId: retrying ? null : templateId,
    data,
    labels,
    settings,
    photo,
    title,
    fontsKey,
    onMapError: handleMapError,
  })
  // Another template starts with its cover; another setting keeps the position.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const playhead = useMemo(() => createPlayhead({ autoPlay }), [templateId, autoPlay])

  const { canShare, setFile, handleDownload, handleShare } = useShareExport(data.stats.activityName, VIDEO_MIME_TYPE)
  const { state, start, cancel } = useVideoExport({
    template,
    renderer,
    activityName: data.stats.activityName,
    setFile,
  })
  const capability = useVideoCapability(template)
  const [dismissed, setDismissed] = useState<VideoFrameRenderer | null>(null)

  // The typed title reaches the renderer a moment later; until then a finished video no longer matches.
  const settling = title !== liveTitle
  const making = state.status === 'encoding'

  useEffect(() => {
    if (!making) {
      return
    }
    setMaking(true)
    return () => setMaking(false)
  }, [making, setMaking])

  return {
    template,
    renderer,
    statsBounds,
    durationMs,
    playhead,
    /** Null while checking. */
    capability,
    making,
    progress: state.status === 'encoding' ? state.progress : 0,
    done: state.status === 'done' && !settling && dismissed !== renderer,
    canMake: !!renderer && !settling && !fontsPending && capability === 'supported',
    canShare,
    /** Part of the map did not load. */
    mapIncomplete: !retrying && mapIssue !== null && mapIssue.templateId === templateId && mapIssue.attempt === attempt,
    retryMap: () => setRetrying(true),
    make() {
      // It must not go on by itself once the video is made.
      playhead.pause()
      setDismissed(null)
      start()
    },
    cancel,
    /** Back from the finished video to the preview. */
    dismiss: () => setDismissed(renderer),
    download: handleDownload,
    share: handleShare,
  }
}

export type VideoOutput = ReturnType<typeof useVideoOutput>
