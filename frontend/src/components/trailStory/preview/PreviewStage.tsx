'use client'

import { useElementSize } from '@mantine/hooks'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import type { TrailStoryRouteLoader } from '@/hooks/trailStory/useTrailStoryRouteLoader'
import { FLYOVER_VIDEO_SIZE } from '@/lib/shareVideo/templates/flyover'
import { EmptyRouteCard } from './EmptyRouteCard'

interface Props {
  className?: string;
  hasRoute: boolean;
  loader: TrailStoryRouteLoader;
  /** The upload guide was closed; files can still be dropped on the page. */
  guideDismissed: boolean;
  onDismissGuide: () => void;
  onCanvas: (canvas: HTMLCanvasElement | null) => void;
}

export function PreviewStage({ className, hasRoute, loader, guideDismissed, onDismissGuide, onCanvas }: Props) {
  const t = useTranslations('trail-story.preview')
  const { ref, width, height } = useElementSize()
  const ratio = FLYOVER_VIDEO_SIZE.width / FLYOVER_VIDEO_SIZE.height
  const frameWidth = Math.max(0, Math.floor(Math.min(width, height * ratio)))

  return (
    <div className={clsx('relative min-h-0 overflow-hidden bg-(--ts-canvas)', className)}>
      <div className={clsx('absolute inset-3 lg:inset-4', hasRoute && 'max-lg:bottom-22')}>
        <div
          ref={ref}
          className="flex h-full w-full items-center justify-center"
        >
          {hasRoute
            ? (
              <canvas
                ref={onCanvas}
                role="img"
                aria-label={t('canvasLabel')}
                width={0}
                height={0}
                className="aspect-9/16 bg-(--mantine-color-dark-8) shadow-lg"
                style={{ width: frameWidth }}
              />
            )
            : !guideDismissed && (
              <EmptyRouteCard
                loader={loader}
                onClose={onDismissGuide}
              />
            )}
        </div>
      </div>
      {hasRoute && (
        <span className="absolute top-1 right-2 rounded-sm bg-(--ts-surface) px-1.5 py-0.5 text-[10px] text-(--ts-muted)">
          {t('attribution')}
        </span>
      )}
    </div>
  )
}
