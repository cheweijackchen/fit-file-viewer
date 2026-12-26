'use client'

import { Button, Slider, Text } from '@mantine/core'
import { IconPhoto, IconRefresh } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { MAX_BACKGROUND_ZOOM, MIN_BACKGROUND_ZOOM } from '@/lib/shareVideo/background'
import { PhotoThumbnail } from './PhotoThumbnail'
import type { BackgroundPhoto } from '../../useBackgroundImage'

const ZOOM_STEP = 0.01
const BLUR_STEP = 0.01

interface Props {
  photo: BackgroundPhoto;
  loading: boolean;
  onReplace: () => void;
  onZoomChange: (zoom: number) => void;
  onBlurChange: (blur: number) => void;
  onReset: () => void;
}

/** The chosen photo: thumbnail, name, replace, zoom, blur and reset. */
export function PhotoAdjustControls({ photo, loading, onReplace, onZoomChange, onBlurChange, onReset }: Props) {
  const t = useTranslations('fit-file-viewer.share.background')
  const sliders = [
    {
      label: t('zoom'),
      min: MIN_BACKGROUND_ZOOM,
      max: MAX_BACKGROUND_ZOOM,
      step: ZOOM_STEP,
      value: photo.transform.zoom,
      format: (value: number) => `${value.toFixed(2)}×`,
      onChange: onZoomChange,
    },
    {
      label: t('blur'),
      min: 0,
      max: 1,
      step: BLUR_STEP,
      value: photo.blur,
      format: (value: number) => `${Math.round(value * 100)}%`,
      onChange: onBlurChange,
    },
  ]

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <PhotoThumbnail image={photo.image} />
        <Text
          truncate
          size="sm"
          title={photo.name}
          className="min-w-0 flex-1"
        >{photo.name}</Text>
        <Button
          variant="default"
          size="xs"
          leftSection={<IconPhoto size={16} />}
          loading={loading}
          onClick={onReplace}
        >
          {t('replace')}
        </Button>
      </div>
      {sliders.map(({ label, format, ...slider }) => (
        <div
          key={label}
          className="flex items-center gap-3"
        >
          <Text
            size="sm"
            fw={500}
            className="min-w-10 shrink-0"
          >{label}</Text>
          <Slider
            {...slider}
            className="min-w-0 flex-1"
            label={format}
            thumbLabel={label}
          />
        </div>
      ))}
      <div className="flex items-center justify-between gap-3">
        <Text
          size="xs"
          c="dimmed"
        >{t('dragHint')}</Text>
        <Button
          variant="default"
          size="xs"
          className="shrink-0"
          leftSection={<IconRefresh size={16} />}
          onClick={onReset}
        >
          {t('reset')}
        </Button>
      </div>
    </div>
  )
}
