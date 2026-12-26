'use client'

import { Loader, SegmentedControl } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useRef } from 'react'
import { PhotoAdjustControls } from './PhotoAdjustControls'
import type { BackgroundImageState, PhotoFrame } from '../../useBackgroundImage'
import { ShareOptionRow } from '../ShareOptionRow'

interface Props<T extends string> {
  options: readonly T[];
  value: T;
  /** The option that shows the photo. */
  photoValue: T;
  onChange: (value: T) => void;
  /** From `useBackgroundImage`. */
  background: BackgroundImageState;
  /** Frame of the template being previewed; the zoom slider keeps the photo covering it. */
  frame: PhotoFrame;
}

type OptionLabelKey = 'transparent' | 'light' | 'dark' | 'photo'

const LABEL_KEYS: Record<string, OptionLabelKey> = {
  transparent: 'transparent',
  light: 'light',
  dark: 'dark',
  image: 'photo',
  photo: 'photo',
}

/**
 * Background choice with its photo. Picking the photo option without a photo opens the file dialog right away and the
 * choice only changes once a photo is decoded; the photo is kept while another background is selected.
 */
export function BackgroundControls<T extends string>({ options, value, photoValue, onChange, background, frame }: Props<T>) {
  const t = useTranslations('fit-file-viewer.share.background')
  const inputRef = useRef<HTMLInputElement>(null)
  // Cleared when the user picks another option while a photo is still decoding.
  const switchPendingRef = useRef(false)
  const { photo, loading } = background

  // Must run synchronously in the click / key event, or browsers block the dialog.
  function openFileDialog() {
    const input = inputRef.current
    if (input) {
      // Lets the same file be picked again.
      input.value = ''
      input.click()
    }
  }

  function handleChange(next: string) {
    if (next === photoValue && !photo) {
      openFileDialog()
      return
    }
    switchPendingRef.current = false
    onChange(next as T)
  }

  async function handleFile(file: File) {
    switchPendingRef.current = true
    if (await background.loadFile(file) && switchPendingRef.current) {
      onChange(photoValue)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <ShareOptionRow label={t('label')}>
        <div className="flex items-center gap-2">
          {loading && !photo && (
            <Loader
              size="xs"
              aria-label={t('loading')}
            />
          )}
          <SegmentedControl
            size="xs"
            value={value}
            aria-label={t('label')}
            data={options.map(id => ({
              value: id,
              label: t(`options.${LABEL_KEYS[id]}`),
            }))}
            onChange={handleChange}
          />
        </div>
      </ShareOptionRow>
      <input
        ref={inputRef}
        hidden
        type="file"
        accept="image/*"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) {
            void handleFile(file)
          }
        }}
      />
      {value === photoValue && photo && (
        <PhotoAdjustControls
          photo={photo}
          loading={loading}
          onReplace={openFileDialog}
          onZoomChange={zoom => background.setZoom(zoom, frame)}
          onBlurChange={background.setBlur}
          onReset={background.reset}
        />
      )}
    </div>
  )
}
