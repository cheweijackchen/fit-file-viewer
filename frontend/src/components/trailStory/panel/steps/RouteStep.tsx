'use client'

import { Alert, FileButton, Loader, UnstyledButton, Button } from '@mantine/core'
import { IconUpload } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { useRef } from 'react'
import type { TrailStoryRouteLoader } from '@/hooks/trailStory/useTrailStoryRouteLoader'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { RouteSummary } from './RouteSummary'

interface Props {
  loader: TrailStoryRouteLoader;
}

export function RouteStep({ loader }: Props) {
  const t = useTranslations('trail-story.route')
  const route = useTrailStoryStore.use.route()
  const resetRef = useRef<() => void>(null)

  function handleFile(file: File | null) {
    if (file) {
      void loader.loadFile(file)
      // So picking the same file again (after an error) is noticed.
      resetRef.current?.()
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Files can also be dropped here: the page-level drop zone covers the panel. */}
      <FileButton
        resetRef={resetRef}
        accept=".fit,.gpx,.zip"
        onChange={handleFile}
      >
        {props => (
          <UnstyledButton
            {...props}
            className="flex! flex-col items-center gap-1.5 rounded-md! border-[1.5px]! border-dashed! border-(--mantine-color-stone-5)! bg-(--ts-inset)! px-3! py-5!"
          >
            {loader.loading
              ? <Loader size={24} />
              : (
                <IconUpload
                  aria-hidden
                  size={24}
                  stroke={1.8}
                />
              )}
            <span className="text-sm font-bold">{t('upload')}</span>
            <span className="text-xs text-(--ts-muted)">{t('uploadHint')}</span>
          </UnstyledButton>
        )}
      </FileButton>

      {loader.errorMessage && (
        <Alert
          color="orange"
          role="alert"
        >
          {loader.errorMessage}
        </Alert>
      )}

      <Button
        variant="default"
        className="h-11! shrink-0"
        onClick={loader.loadDemo}
      >
        {t('useDemo')}
      </Button>

      {route
        ? <RouteSummary route={route} />
        : <div className="text-xs leading-relaxed text-(--ts-muted)">{t('privacy')}</div>}
    </div>
  )
}
