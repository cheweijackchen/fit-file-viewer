'use client'

import { Button } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { type ComponentProps, useMemo, useRef, useSyncExternalStore } from 'react'
import { SharePreview } from '@/components/ActivityShareDialog/components/SharePreview'
import { VideoPreloadBadge } from '@/components/ActivityShareDialog/components/video/VideoPreloadBadge'
import { useVideoPreload } from '@/components/ActivityShareDialog/useVideoPreload'
import { useVideoPreviewLoop } from '@/components/ActivityShareDialog/useVideoPreviewLoop'
import type { VideoTemplate } from '@/lib/shareVideo/types'
import type { VideoOutput } from './useVideoOutput'

const PREVIEW_SCALE = 0.5

type Gestures = Pick<ComponentProps<typeof SharePreview>, 'onPan' | 'onZoom'>

interface Props extends Gestures {
  template: VideoTemplate;
  output: VideoOutput;
}

/** The video template at the output's playhead; its finished picture until it is played. */
export function LiveVideo({ template, output, onPan, onZoom }: Props) {
  const t = useTranslations('trail-recap.preview')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { renderer, making, playhead } = output
  const previewSize = useMemo(() => ({
    width: Math.round(template.size.width * PREVIEW_SCALE),
    height: Math.round(template.size.height * PREVIEW_SCALE),
  }), [template])
  // The cover needs no map; it is loaded with the first real frame.
  const cover = useSyncExternalStore(playhead.subscribe, playhead.isCover, playhead.isCover)
  // The exporter uses the same map, so nothing here may touch it meanwhile.
  const preload = useVideoPreload({
    renderer,
    size: previewSize,
    enabled: !making && !cover,
  })
  useVideoPreviewLoop(canvasRef, {
    renderer,
    size: template.size,
    durationMs: renderer?.durationMs ?? output.durationMs,
    scale: PREVIEW_SCALE,
    paused: making,
    playhead,
    redrawKey: preload.loading,
  })
  const problem = preload.failed ? 'mapFailed' : (output.mapIncomplete ? 'mapIncomplete' : null)

  return (
    <>
      <SharePreview
        canvasRef={canvasRef}
        backdrop="dark"
        onPan={onPan}
        onZoom={onZoom}
      />
      <VideoPreloadBadge
        loading={preload.loading && !problem}
        progress={preload.progress}
      />
      {problem && !making && (
        <div
          role="alert"
          className="absolute inset-x-2 top-2 flex flex-col items-center gap-2 rounded-(--mantine-radius-md) bg-black/80 p-3 text-center text-xs leading-relaxed text-white"
        >
          {t(problem)}
          <Button
            variant="default"
            size="xs"
            onClick={output.retryMap}
          >
            {t('retry')}
          </Button>
        </div>
      )}
    </>
  )
}
