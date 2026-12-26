'use client'

import { Progress } from '@mantine/core'
import { IconAdjustmentsHorizontal, IconCheck, IconDownload, IconMovie, IconShare } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { VideoUnsupportedAlert } from '@/components/ActivityShareDialog/components/video/VideoUnsupportedAlert'
import { ActionButton } from './ActionButton'
import type { VideoOutput } from './useVideoOutput'

const ICON_SIZE = 18

interface Props {
  output: VideoOutput;
  /** Opens the settings; absent = the layout has its own button (desktop). */
  onAdjust?: () => void;
  /** Leaves the finished video (phones). */
  onFinish?: () => void;
}

/** Make the video, follow or cancel it, then download or share it. */
export function VideoActions({ output, onAdjust, onFinish }: Props) {
  const t = useTranslations('trail-recap.preview')
  const tShare = useTranslations('fit-file-viewer.share')
  const { template, capability, making, done } = output

  if (making) {
    const percent = Math.round(output.progress * 100)
    return (
      <div className="flex w-full flex-col gap-3">
        <div className="flex items-center justify-between text-sm">
          <span>{t('making')}</span>
          <span className="tabular-nums">{`${percent}%`}</span>
        </div>
        <Progress
          value={percent}
          aria-label={t('making')}
        />
        <div className="flex">
          <ActionButton onClick={output.cancel}>{tShare('video.cancel')}</ActionButton>
        </div>
      </div>
    )
  }

  if (done) {
    return (
      <div className="flex w-full flex-wrap gap-2">
        <ActionButton
          primary
          icon={<IconDownload size={ICON_SIZE} />}
          onClick={output.download}
        >
          {tShare('video.download')}
        </ActionButton>
        {output.canShare && (
          <ActionButton
            icon={<IconShare size={ICON_SIZE} />}
            onClick={output.share}
          >
            {tShare('systemShare')}
          </ActionButton>
        )}
        {onFinish && (
          <ActionButton
            icon={<IconCheck size={ICON_SIZE} />}
            onClick={onFinish}
          >
            {t('finish')}
          </ActionButton>
        )}
      </div>
    )
  }

  return (
    <div className="flex w-full flex-wrap gap-2">
      {onAdjust && (
        <ActionButton
          opensAdjust
          icon={<IconAdjustmentsHorizontal size={ICON_SIZE} />}
          onClick={onAdjust}
        >
          {t('adjust')}
        </ActionButton>
      )}
      <ActionButton
        primary
        icon={<IconMovie size={ICON_SIZE} />}
        disabled={!output.canMake}
        onClick={output.make}
      >
        {t('make')}
      </ActionButton>
      {template && capability && capability !== 'supported' && (
        <VideoUnsupportedAlert
          capability={capability}
          template={template}
        />
      )}
    </div>
  )
}
