'use client'

import { ActionIcon } from '@mantine/core'
import { IconPlayerPauseFilled, IconPlayerPlayFilled } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useState, useRef } from 'react'
import type { PreviewPoint, PreviewSize, VideoFrameRenderer, VideoTemplate } from '@/lib/shareVideo/types'
import { useBackgroundGestures } from '../../useBackgroundGestures'
import { useVideoPreviewLoop } from '../../useVideoPreviewLoop'

const PREVIEW_SCALE = 0.5

interface Props {
  template: VideoTemplate;
  renderer: VideoFrameRenderer | null;
  paused: boolean;
  /** Set while the background image can be dragged; receives the delta in preview (CSS) pixels. */
  onPan?: (deltaX: number, deltaY: number, previewSize: PreviewSize) => void;
  /** Set while the background image can be zoomed (pinch / wheel); anchor is in preview pixels from the top-left. */
  onZoom?: (scale: number, anchor: PreviewPoint, previewSize: PreviewSize) => void;
}

/** Looping preview of the selected video template; drag pans and pinch / wheel zooms the background image when set. */
export function VideoPreview({ template, renderer, paused, onPan, onZoom }: Props) {
  const t = useTranslations('fit-file-viewer.share.video')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // The user's pause belongs to one renderer: any rebuild (option change) or template switch plays again.
  const [pause, setPause] = useState<{ renderer: VideoFrameRenderer | null; paused: boolean; }>({
    renderer: null,
    paused: false 
  })
  const userPaused = pause.renderer === renderer && pause.paused
  const { containerRef, handlers } = useBackgroundGestures({
    onPan,
    onZoom 
  })

  useVideoPreviewLoop(canvasRef, {
    renderer,
    size: template.size,
    durationMs: renderer?.durationMs ?? template.duration.defaultMs,
    scale: PREVIEW_SCALE,
    paused: paused || userPaused,
  })

  return (
    <div
      ref={containerRef}
      className={clsx('relative size-full overflow-hidden rounded-md bg-(--mantine-color-dark-8)', (onPan || onZoom) && 'cursor-grab touch-none select-none active:cursor-grabbing')}
      {...handlers}
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none size-full"
      />
      {/* Bottom-right of the preview, as requested; on phones the preview ends above the collapsed sheet. */}
      {/* Wrapper positions it: Mantine's unlayered `position: relative` beats Tailwind's `absolute` on the button itself. */}
      <div className="absolute right-2 bottom-2">
        <ActionIcon
          variant="transparent"
          size="lg"
          radius="xl"
          disabled={paused}
          aria-label={userPaused ? t('play') : t('pause')}
          className="bg-[color-mix(in_srgb,var(--mantine-color-gray-7)_60%,transparent)]! text-white! ring-1 ring-white/30 backdrop-blur-sm hover:bg-[color-mix(in_srgb,var(--mantine-color-gray-7)_80%,transparent)]!"
          onPointerDown={event => event.stopPropagation()}
          onClick={() => setPause({
            renderer,
            paused: !userPaused 
          })}
        >
          {userPaused ? <IconPlayerPlayFilled size={18} /> : <IconPlayerPauseFilled size={18} />}
        </ActionIcon>
      </div>
    </div>
  )
}
