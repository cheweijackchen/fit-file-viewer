'use client'

import { Button, Progress, Text } from '@mantine/core'
import { IconMovie } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { ShareActionBar } from '../ShareActionBar'

export type VideoExportBarState =
  | { status: 'idle'; }
  | { status: 'encoding'; progress: number; }
  | { status: 'done'; }

interface Props {
  state: VideoExportBarState;
  disabled: boolean;
  canShare: boolean;
  onCreate: () => void;
  onCancel: () => void;
  onDownload: () => void;
  onShare: () => void;
}

function noop() {}

const FOOTER_CLASS = 'flex shrink-0 items-center gap-3 border-t border-(--mantine-color-default-border) bg-(--mantine-color-body) px-4 py-3'

/** Sticky footer: Create → progress + Cancel → Download / Share. */
export function VideoExportBar({ state, disabled, canShare, onCreate, onCancel, onDownload, onShare }: Props) {
  const t = useTranslations('fit-file-viewer.share')

  if (state.status === 'done') {
    return (
      <ShareActionBar
        preparing={false}
        failed={false}
        canShare={canShare}
        canCopy={false}
        downloadLabel={t('video.download')}
        onDownload={onDownload}
        onShare={onShare}
        onCopy={noop}
        onRetry={onCreate}
      />
    )
  }

  if (state.status === 'encoding') {
    const percent = Math.round(state.progress * 100)
    return (
      <div className={FOOTER_CLASS}>
        <Progress
          className="min-w-0 flex-1"
          value={percent}
          aria-label={t('video.creating')}
        />
        <Text
          size="sm"
          className="w-12 shrink-0 text-right tabular-nums"
        >{percent}%</Text>
        <Button
          variant="default"
          onClick={onCancel}
        >
          {t('video.cancel')}
        </Button>
      </div>
    )
  }

  return (
    <div className={FOOTER_CLASS}>
      <Button
        fullWidth
        leftSection={<IconMovie size={18} />}
        disabled={disabled}
        onClick={onCreate}
      >
        {t('video.create')}
      </Button>
    </div>
  )
}
