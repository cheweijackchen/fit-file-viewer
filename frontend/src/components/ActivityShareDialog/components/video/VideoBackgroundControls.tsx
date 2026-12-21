'use client'

import { Button, FileButton, SegmentedControl, Slider, Text } from '@mantine/core'
import { IconPhoto, IconRefresh } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import type { ShareTextColorId } from '@/lib/shareImage/types'
import { MAX_BACKGROUND_ZOOM, MIN_BACKGROUND_ZOOM } from '@/lib/shareVideo/background'
import type { VideoBackgroundKind } from '@/lib/shareVideo/types'
import { ShareOptionRow } from '../ShareOptionRow'
import { ShareTextColorPicker } from '../ShareTextColorPicker'

const BACKGROUND_KINDS: VideoBackgroundKind[] = ['light', 'dark', 'image']
const ZOOM_STEP = 0.01

interface Props {
  kind: VideoBackgroundKind;
  onKindChange: (kind: VideoBackgroundKind) => void;
  hasImage: boolean;
  loadingImage: boolean;
  onImageSelect: (file: File) => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onReset: () => void;
  textColor: ShareTextColorId;
  /** false = the template draws no text, so the text color is hidden. */
  showTextColor: boolean;
  onTextColorChange: (value: ShareTextColorId) => void;
}

/** Light / dark / photo background. Photo adds upload, zoom, reset and a text color (light/dark pick it automatically). */
export function VideoBackgroundControls({
  kind,
  onKindChange,
  hasImage,
  loadingImage,
  onImageSelect,
  zoom,
  onZoomChange,
  onReset,
  textColor,
  showTextColor,
  onTextColorChange,
}: Props) {
  const t = useTranslations('fit-file-viewer.share')

  return (
    <div className="flex flex-col gap-4">
      <ShareOptionRow label={t('video.background')}>
        <SegmentedControl
          size="xs"
          value={kind}
          data={BACKGROUND_KINDS.map(id => ({
            value: id,
            label: t(`video.backgrounds.${id}`) 
          }))}
          onChange={value => onKindChange(value as VideoBackgroundKind)}
        />
      </ShareOptionRow>
      {kind === 'image' && (
        <>
          <ShareOptionRow label={t('video.image')}>
            <FileButton
              accept="image/*"
              onChange={file => file && onImageSelect(file)}
            >
              {props => (
                <Button
                  {...props}
                  variant="default"
                  size="xs"
                  leftSection={<IconPhoto size={16} />}
                  loading={loadingImage}
                >
                  {hasImage ? t('video.replaceImage') : t('video.chooseImage')}
                </Button>
              )}
            </FileButton>
          </ShareOptionRow>
          {hasImage && (
            <>
              <div className="flex items-center gap-3">
                <Text
                  size="sm"
                  fw={500}
                >{t('video.zoom')}</Text>
                <Slider
                  className="min-w-0 flex-1"
                  min={MIN_BACKGROUND_ZOOM}
                  max={MAX_BACKGROUND_ZOOM}
                  step={ZOOM_STEP}
                  value={zoom}
                  label={value => `${value.toFixed(2)}×`}
                  thumbLabel={t('video.zoom')}
                  onChange={onZoomChange}
                />
                <Button
                  variant="default"
                  size="xs"
                  leftSection={<IconRefresh size={16} />}
                  onClick={onReset}
                >
                  {t('video.resetImage')}
                </Button>
              </div>
              <Text
                size="xs"
                c="dimmed"
              >{t('video.dragHint')}</Text>
            </>
          )}
          {showTextColor && (
            <ShareOptionRow label={t('textColor')}>
              <ShareTextColorPicker
                value={textColor}
                onChange={onTextColorChange}
              />
            </ShareOptionRow>
          )}
        </>
      )}
    </div>
  )
}
