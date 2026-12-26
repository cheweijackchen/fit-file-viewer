'use client'

import { Button, Progress } from '@mantine/core'
import { useTranslations } from 'next-intl'
import type { TrailStoryExportState } from '@/hooks/trailStory/useTrailStoryExport'

interface Props {
  state: Extract<TrailStoryExportState, { status: 'making'; }>;
  onCancel: () => void;
}

export function ExportMaking({ state, onCancel }: Props) {
  const t = useTranslations('trail-story.export')
  const percent = Math.floor(state.progress * 100)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-5xl font-semibold">
          {percent}
          %
        </span>
        <span className="font-mono text-[13px] text-(--ts-muted)">
          {t('frames', {
            done: state.doneFrames,
            total: state.totalFrames,
          })}
        </span>
      </div>
      <Progress
        value={percent}
        size="lg"
        aria-label={t('progressLabel')}
      />
      <div className="text-[13px] leading-relaxed text-(--ts-muted)">{t('makingNote')}</div>
      <Button
        data-export-focus
        variant="default"
        size="md"
        className="h-13! shrink-0"
        onClick={onCancel}
      >
        {t('cancel')}
      </Button>
    </div>
  )
}
