'use client'

import { Alert, Button, Card, CloseButton, FileButton } from '@mantine/core'
import { IconUpload } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { useRef } from 'react'
import type { TrailStoryRouteLoader } from '@/hooks/trailStory/useTrailStoryRouteLoader'

interface Props {
  loader: TrailStoryRouteLoader;
  /** Narrow screens, where files cannot be dragged in. */
  compact: boolean;
  onClose: () => void;
}

export function EmptyRouteCard({ loader, compact, onClose }: Props) {
  const t = useTranslations('trail-story.preview')
  const resetRef = useRef<() => void>(null)

  function handleFile(file: File | null) {
    if (file) {
      void loader.loadFile(file)
      // So picking the same file again (after an error) is noticed.
      resetRef.current?.()
    }
  }

  return (
    <Card
      withBorder
      className="max-h-full w-full max-w-110 items-center gap-3 overflow-y-auto! text-center"
    >
      <CloseButton
        size={44}
        iconSize={20}
        aria-label={t('close')}
        className="absolute! top-2 right-2"
        onClick={onClose}
      />
      <IconUpload
        aria-hidden
        size={32}
        stroke={1.8}
        className="shrink-0"
      />
      <h2 className="m-0 text-2xl font-bold max-lg:text-lg">{t('emptyTitle')}</h2>
      <div className="text-sm text-(--ts-muted)">{t(compact ? 'emptyHintCompact' : 'emptyHint')}</div>
      {loader.errorMessage && (
        <Alert
          color="orange"
          role="alert"
          className="self-stretch"
        >
          {loader.errorMessage}
        </Alert>
      )}
      <FileButton
        accept=".fit,.gpx,.zip"
        resetRef={resetRef}
        onChange={handleFile}
      >
        {props => (
          <Button
            {...props}
            size="md"
            loading={loader.loading}
            className="h-13! shrink-0 self-stretch"
          >
            {t('chooseFile')}
          </Button>
        )}
      </FileButton>
    </Card>
  )
}
