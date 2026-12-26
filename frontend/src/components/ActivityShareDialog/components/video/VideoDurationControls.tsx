'use client'

import { Slider, Text } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import type { VideoTemplate } from '@/lib/shareVideo/types'

const DURATION_MARK_SECONDS = [6, 10, 20, 30]

interface Props {
  template: VideoTemplate;
  durationMs: number;
  /** Called with the released value only: renderers (a WebGL map) are rebuilt for it. */
  onChange: (durationMs: number) => void;
}

/** Length of the video, within the template's range. */
export function VideoDurationControls({ template, durationMs, onChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  // Follows the slider live; belongs to the template it was dragged for.
  const [draft, setDraft] = useState<{ id: VideoTemplate['id']; ms: number; } | null>(null)
  const draftMs = draft?.id === template.id ? draft.ms : durationMs

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-3">
        <Text
          size="sm"
          fw={500}
        >{t('video.duration')}</Text>
        <Text
          size="sm"
          c="dimmed"
          className="tabular-nums"
        >{t('video.durationValue', { seconds: draftMs / 1000 })}</Text>
      </div>
      <Slider
        className="mb-5"
        min={template.duration.minMs}
        max={template.duration.maxMs}
        step={template.duration.stepMs}
        value={draftMs}
        label={null}
        marks={(template.duration.marksSeconds ?? DURATION_MARK_SECONDS).map(seconds => ({
          value: seconds * 1000,
          label: `${seconds}`,
        }))}
        thumbLabel={t('video.duration')}
        onChange={ms => setDraft({
          id: template.id,
          ms,
        })}
        onChangeEnd={(ms) => {
          onChange(ms)
          setDraft(null)
        }}
      />
    </div>
  )
}
