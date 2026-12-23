'use client'

import { Alert, Button } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'

interface Props {
  progress: number;
  /** A retry now would not be aborted by a rebuild of the renderer. */
  ready: boolean;
  onRetry: () => void;
  onAdjust: () => void;
}

export function ExportFailed({ progress, ready, onRetry, onAdjust }: Props) {
  const t = useTranslations('trail-story.export')

  return (
    <div className="flex flex-col gap-5">
      <Alert
        color="orange"
        role="alert"
        icon={<IconAlertTriangle />}
        title={t('failedTitle')}
      >
        {t('failedText', { percent: Math.floor(progress * 100) })}
      </Alert>
      <div className="flex gap-2">
        <Button
          data-export-focus
          autoContrast
          size="md"
          className="h-13! flex-1"
          disabled={!ready}
          onClick={onRetry}
        >
          {t('retry')}
        </Button>
        <Button
          variant="default"
          size="md"
          className="h-13! flex-1"
          onClick={onAdjust}
        >
          {t('adjust')}
        </Button>
      </div>
    </div>
  )
}
