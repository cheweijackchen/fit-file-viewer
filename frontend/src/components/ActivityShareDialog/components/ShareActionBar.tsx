'use client'

import { ActionIcon, Button } from '@mantine/core'
import { IconCopy, IconDownload, IconShare } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'

interface Props {
  preparing: boolean;
  failed: boolean;
  canShare: boolean;
  canCopy: boolean;
  onDownload: () => void;
  onShare: () => void;
  onCopy: () => void;
  onRetry: () => void;
  /** Overrides the download button text (defaults to the PNG label). */
  downloadLabel?: string;
}

/** Sticky footer. Narrow screens: share/copy collapse to icon buttons, download keeps its text. */
export function ShareActionBar({ preparing, failed, canShare, canCopy, onDownload, onShare, onCopy, onRetry, downloadLabel }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  // After a failed preparation the first click retries instead of acting on a missing file.
  const guard = (action: () => void) => () => (failed ? onRetry() : action())

  const secondary = [
    {
      key: 'share',
      visible: canShare,
      label: t('systemShare'),
      icon: <IconShare size={18} />,
      onClick: guard(onShare) 
    },
    {
      key: 'copy',
      visible: canCopy,
      label: t('copy'),
      icon: <IconCopy size={18} />,
      onClick: guard(onCopy) 
    },
  ].filter(item => item.visible)

  return (
    <div className="flex shrink-0 gap-2 border-t border-(--mantine-color-default-border) bg-(--mantine-color-body) px-4 py-3">
      <div className="min-w-0 flex-1">
        <Button
          fullWidth
          leftSection={<IconDownload size={18} />}
          loading={preparing}
          onClick={guard(onDownload)}
        >
          {downloadLabel ?? t('download')}
        </Button>
      </div>
      {secondary.map(item => (
        <div
          key={item.key}
          className="contents"
        >
          <div className="hidden min-w-0 flex-1 md:block">
            <Button
              fullWidth
              variant="default"
              leftSection={item.icon}
              loading={preparing}
              onClick={item.onClick}
            >
              {item.label}
            </Button>
          </div>
          <div className="md:hidden">
            <ActionIcon
              variant="default"
              size={36}
              loading={preparing}
              aria-label={item.label}
              onClick={item.onClick}
            >
              {item.icon}
            </ActionIcon>
          </div>
        </div>
      ))}
    </div>
  )
}
