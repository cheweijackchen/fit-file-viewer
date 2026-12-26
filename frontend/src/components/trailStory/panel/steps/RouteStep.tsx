'use client'

import { Alert, FileButton, Loader, UnstyledButton, Button } from '@mantine/core'
import { IconUpload } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { useId, useRef } from 'react'
import { MAX_FILE_SIZE_IN_MB } from '@/constants/fitData'
import type { TrailStoryRouteLoader } from '@/hooks/trailStory/useTrailStoryRouteLoader'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { RouteSummary } from './RouteSummary'

interface Props {
  loader: TrailStoryRouteLoader;
  removeDisabled: boolean;
  onRemove: () => void;
}

export function RouteStep({ loader, removeDisabled, onRemove }: Props) {
  const t = useTranslations('trail-story.route')
  const route = useTrailStoryStore.use.route()
  const resetRef = useRef<() => void>(null)
  const uploadRef = useRef<HTMLButtonElement>(null)
  const listTitleId = useId()

  function handleFile(file: File | null) {
    if (file) {
      void loader.loadFile(file)
      // So picking the same file again (after an error) is noticed.
      resetRef.current?.()
    }
  }

  function handleRemove() {
    onRemove()
    // The removed card held the focus.
    uploadRef.current?.focus()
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
            ref={uploadRef}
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
            <span className="text-xs text-(--ts-muted)">{t('uploadHint', { maxSize: MAX_FILE_SIZE_IN_MB })}</span>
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
        ? (
          <div className="flex flex-col gap-2">
            <div
              id={listTitleId}
              className="text-[13px] font-semibold"
            >
              {t('loaded')}
            </div>
            <ul
              aria-labelledby={listTitleId}
              className="m-0 flex list-none flex-col gap-3 p-0"
            >
              <li>
                <RouteSummary
                  route={route}
                  removeDisabled={removeDisabled}
                  onRemove={handleRemove}
                />
              </li>
            </ul>
          </div>
        )
        : <div className="text-xs leading-relaxed text-(--ts-muted)">{t('privacy')}</div>}
    </div>
  )
}
