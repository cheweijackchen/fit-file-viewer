'use client'

import { Button, NativeSelect, SegmentedControl } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { FRAME_SIZES, VIDEO_ASPECTS, VIDEO_QUALITIES, type VideoAspect, type VideoQuality } from '@/lib/shareVideo/videoSize'
import { TRAIL_STORY_FPS_OPTIONS, type TrailStoryFps } from '@/lib/trailStory/settings'
import { Field } from '../Field'
import type { ExportStepProps } from './ExportStep'
import { ExportSummary } from './ExportSummary'

/** Longer side (px) of the small frame shape shown with each ratio. */
const SHAPE_SIZE = 28

function RatioLabel({ aspect }: { aspect: VideoAspect; }) {
  const { width, height } = FRAME_SIZES[aspect]
  const scale = SHAPE_SIZE / Math.max(width, height)
  return (
    <span className="flex flex-col items-center gap-1 py-1">
      <span className="flex h-7 items-center">
        <span
          aria-hidden
          className="box-border block rounded-xs border-2 border-solid border-current"
          style={{
            width: width * scale,
            height: height * scale,
          }}
        />
      </span>
      <span className="font-mono text-[13px] font-medium">{aspect}</span>
    </span>
  )
}

export function ExportIdle({
  support, supports, hasRoute, ready, durationMs, aspect, quality, fps, onOutputChange, onStart, onGoToRoute,
}: ExportStepProps) {
  const t = useTranslations('trail-story.export')
  const worksAtSomeRate = (option: { aspect: VideoAspect; quality: VideoQuality; }) => TRAIL_STORY_FPS_OPTIONS.some(rate => supports({
    ...option,
    fps: rate,
  }))
  const ratios = VIDEO_ASPECTS.map(value => ({
    value,
    label: <RatioLabel aspect={value} />,
    disabled: !VIDEO_QUALITIES.some(option => worksAtSomeRate({
      aspect: value,
      quality: option,
    })),
  }))
  const qualities = VIDEO_QUALITIES.map(value => ({
    value,
    label: value,
    disabled: !worksAtSomeRate({
      aspect,
      quality: value,
    }),
  }))
  const rates = TRAIL_STORY_FPS_OPTIONS.map(value => ({
    value: String(value),
    label: `${value} fps`,
    disabled: !supports({
      aspect,
      quality,
      fps: value,
    }),
  }))
  const someDisabled = [...ratios, ...qualities, ...rates].some(option => option.disabled)

  return (
    <div className="flex flex-col gap-6">
      <Field label={t('ratio')}>
        <SegmentedControl
          fullWidth
          aria-label={t('ratio')}
          value={aspect}
          data={ratios}
          onChange={value => onOutputChange({ aspect: value as VideoAspect })}
        />
      </Field>
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-3">
          <NativeSelect
            label={t('quality')}
            value={quality}
            data={qualities}
            onChange={event => onOutputChange({ quality: event.currentTarget.value as VideoQuality })}
          />
          <NativeSelect
            label={t('fps')}
            value={String(fps)}
            data={rates}
            onChange={event => onOutputChange({ fps: Number(event.currentTarget.value) as TrailStoryFps })}
          />
        </div>
        {support === 'combo-unsupported' && (
          <div
            role="alert"
            className="text-xs text-(--mantine-color-error)"
          >
            {t('comboUnsupported', {
              ratio: aspect,
              quality,
              fps,
            })}
          </div>
        )}
        {support !== 'combo-unsupported' && someDisabled && <div className="text-xs text-(--ts-muted)">{t('someUnsupported')}</div>}
      </div>
      <div className="flex flex-col gap-2">
        <ExportSummary
          durationMs={durationMs}
          aspect={aspect}
          quality={quality}
          fps={fps}
        />
        <Button
          data-export-focus
          size="md"
          className="h-13! shrink-0"
          loading={hasRoute && (!ready || support === 'checking')}
          disabled={!hasRoute || support === 'combo-unsupported'}
          onClick={onStart}
        >
          {t('start')}
        </Button>
        {!hasRoute && (
          <>
            <div className="text-[13px] text-(--ts-muted)">{t('noRoute')}</div>
            <Button
              variant="default"
              size="md"
              className="h-13! shrink-0"
              onClick={onGoToRoute}
            >
              {t('goToRoute')}
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
