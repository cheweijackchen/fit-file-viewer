'use client'

import { Loader } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useVideoRenderers } from '@/components/ActivityShareDialog/useVideoRenderers'
import type { ShareLabels, ShareRenderData } from '@/lib/shareImage/types'
import { VIDEO_TEMPLATES } from '@/lib/shareVideo/templates'
import type { ShareVideoTemplateId, VideoBackground } from '@/lib/shareVideo/types'
import { resolveDurationMs, resolveVideoTextColor } from '@/lib/trailRecap/templates'
import type { TrailRecapSettings } from '@/store/trailRecap/trailRecapSlice'

const THUMBNAIL_SCALE = 0.4

interface Props {
  templateId: ShareVideoTemplateId;
  data: ShareRenderData;
  labels: ShareLabels;
  settings: TrailRecapSettings;
  title: string | null;
  fontsKey: string;
}

/** The finished state of a video template drawn small; map templates use satellite tiles, never a WebGL map. */
export function VideoThumbnail({ templateId, data, labels, settings, title, fontsKey }: Props) {
  const t = useTranslations('trail-recap.wall')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [tiles, setTiles] = useState<'loading' | 'loaded' | 'failed'>('loading')
  const { color, textColor, videoBackground, statKeys, durations, trackPosition, cameraDistance, statsPlacements, statsOffsets } = settings

  const templateIds = useMemo(() => [templateId], [templateId])
  const durationMs = resolveDurationMs(templateId, data, durations[templateId])
  const ownDurations = useMemo(
    () => ({ [templateId]: durationMs }) as Record<ShareVideoTemplateId, number>,
    [templateId, durationMs],
  )
  const background = useMemo<VideoBackground>(
    () => ({ kind: videoBackground === 'light' ? 'light' : 'dark' }),
    [videoBackground],
  )
  const { renderers } = useVideoRenderers({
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
  })
  const renderer = renderers?.[templateId] ?? null
  const { size } = VIDEO_TEMPLATES[templateId]

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || !renderer) {
      return
    }
    canvas.width = Math.round(size.width * THUMBNAIL_SCALE)
    canvas.height = Math.round(size.height * THUMBNAIL_SCALE)
    function draw() {
      ctx!.save()
      ctx!.scale(THUMBNAIL_SCALE, THUMBNAIL_SCALE)
      if (renderer!.drawThumbnail) {
        renderer!.drawThumbnail(ctx!)
      } else {
        renderer!.drawFrame(ctx!, renderer!.durationMs)
      }
      ctx!.restore()
    }

    let cancelled = false
    const loading = renderer.loadThumbnail?.()
    // The simple version first; map templates are drawn again once their tiles arrive.
    draw()
    loading
      ?.then(() => {
        if (!cancelled) {
          draw()
          setTiles('loaded')
        }
      })
      .catch((error: unknown) => {
        console.warn(`Map of "${templateId}" could not be loaded, keeping the simple thumbnail.`, error)
        if (!cancelled) {
          setTiles('failed')
        }
      })
    return () => {
      cancelled = true
    }
  }, [templateId, renderer, size])

  const usesTiles = !!renderer?.loadThumbnail

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden
        className="block size-full bg-(--mantine-color-dark-8)"
      />
      {usesTiles && tiles === 'loading' && (
        <Loader
          aria-hidden
          size="sm"
          className="absolute top-2 left-2"
        />
      )}
      {usesTiles && tiles === 'failed' && (
        <span className="absolute inset-x-2 bottom-2 rounded-(--mantine-radius-sm) bg-black/75 px-2 py-1 text-center text-xs text-white">
          {t('mapFailed')}
        </span>
      )}
    </>
  )
}
