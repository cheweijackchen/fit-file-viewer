'use client'

import { ActionIcon } from '@mantine/core'
import { IconPlayerPauseFilled, IconPlayerPlayFilled } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useRef, useState, useSyncExternalStore } from 'react'
import type { Playhead } from '@/lib/shareVideo/playhead'
import type { PreviewPoint, PreviewSize, VideoFrameRenderer, VideoTemplate } from '@/lib/shareVideo/types'
import { VideoPreloadBadge } from './VideoPreloadBadge'
import { useBackgroundGestures } from '../../useBackgroundGestures'
import { useVideoPreload } from '../../useVideoPreload'
import { useVideoPreviewLoop } from '../../useVideoPreviewLoop'

const PREVIEW_SCALE = 0.5
const NO_SUBSCRIPTION = () => () => undefined

interface Props {
  template: VideoTemplate;
  renderer: VideoFrameRenderer | null;
  paused: boolean;
  /** Rests on its cover until the play button is pressed; absent = plays by itself, in a loop. */
  playhead?: Playhead;
  /** Set while the background image can be dragged; receives the delta in preview (CSS) pixels. */
  onPan?: (deltaX: number, deltaY: number, previewSize: PreviewSize) => void;
  /** Set while the background image can be zoomed (pinch / wheel); anchor is in preview pixels from the top-left. */
  onZoom?: (scale: number, anchor: PreviewPoint, previewSize: PreviewSize) => void;
}

/** Preview of the selected video template; drag pans and pinch / wheel zooms the background image when set. */
export function VideoPreview({ template, renderer, paused, playhead, onPan, onZoom }: Props) {
  const t = useTranslations('fit-file-viewer.share.video')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const durationMs = renderer?.durationMs ?? template.duration.defaultMs
  const subscribe = playhead?.subscribe ?? NO_SUBSCRIPTION
  const isPlaying = playhead?.isPlaying ?? (() => true)
  const isCover = playhead?.isCover ?? (() => false)
  const playheadPlaying = useSyncExternalStore(subscribe, isPlaying, isPlaying)
  const cover = useSyncExternalStore(subscribe, isCover, isCover)
  // Without a playhead, the user's pause belongs to one renderer: any rebuild (option change) or template switch plays again.
  const [pause, setPause] = useState<{ renderer: VideoFrameRenderer | null; paused: boolean; }>({
    renderer: null,
    paused: false 
  })
  const userPaused = !playhead && pause.renderer === renderer && pause.paused
  const playing = playhead ? playheadPlaying : !userPaused
  const previewSize = {
    width: Math.round(template.size.width * PREVIEW_SCALE),
    height: Math.round(template.size.height * PREVIEW_SCALE),
  }
  const preload = useVideoPreload({
    renderer,
    size: previewSize,
    // The cover needs no map; it is loaded with the first real frame.
    enabled: !paused && !cover,
  })
  const { containerRef, handlers } = useBackgroundGestures({
    onPan,
    onZoom 
  })

  useVideoPreviewLoop(canvasRef, {
    renderer,
    size: template.size,
    durationMs,
    scale: PREVIEW_SCALE,
    paused: paused || userPaused,
    playhead,
    redrawKey: playhead && preload.loading,
  })

  function handleToggle() {
    if (!playhead) {
      setPause({
        renderer,
        paused: !userPaused,
      })
    } else if (playing) {
      playhead.pause()
    } else {
      playhead.play(durationMs)
    }
  }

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
      {/* Top-center: the tile preload runs in the background while the preview already plays. */}
      {/* The bottom edge is taken by the play button (desktop) and the carousel dots (phone). */}
      <VideoPreloadBadge
        loading={preload.loading}
        progress={preload.progress}
      />
      {/* Bottom-right of the preview, as requested; on phones the preview ends above the collapsed sheet. */}
      {/* Wrapper positions it: Mantine's unlayered `position: relative` beats Tailwind's `absolute` on the button itself. */}
      <div className="absolute right-2 bottom-2">
        <ActionIcon
          variant="transparent"
          size="lg"
          radius="xl"
          disabled={paused}
          aria-label={playing ? t('pause') : t('play')}
          className="bg-[color-mix(in_srgb,var(--mantine-color-gray-7)_60%,transparent)]! text-white! ring-1 ring-white/30 backdrop-blur-sm hover:bg-[color-mix(in_srgb,var(--mantine-color-gray-7)_80%,transparent)]!"
          onPointerDown={event => event.stopPropagation()}
          onClick={handleToggle}
        >
          {playing ? <IconPlayerPauseFilled size={18} /> : <IconPlayerPlayFilled size={18} />}
        </ActionIcon>
      </div>
    </div>
  )
}
