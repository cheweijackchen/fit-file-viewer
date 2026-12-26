'use client'

import { Text } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { BackgroundControls } from '@/components/ActivityShareDialog/components/background/BackgroundControls'
import { ShareColorPicker } from '@/components/ActivityShareDialog/components/ShareColorPicker'
import { ShareOptionRow } from '@/components/ActivityShareDialog/components/ShareOptionRow'
import { ShareTextColorPicker } from '@/components/ActivityShareDialog/components/ShareTextColorPicker'
import { ShareTitleControls } from '@/components/ActivityShareDialog/components/ShareTitleControls'
import type { BackgroundImageState, PhotoFrame } from '@/components/ActivityShareDialog/useBackgroundImage'
import type { ImageBackgroundKind } from '@/components/ActivityShareDialog/useShareSettings'
import { InterfaceLanguageLabelsCheckbox } from '@/components/shareLabels/InterfaceLanguageLabelsCheckbox'
import type { ShareTemplateId } from '@/lib/shareImage/types'
import { drawsStatLabels } from '@/lib/shareLabels/labelledTemplates'
import type { TrailRecapSettings } from '@/store/trailRecap/trailRecapSlice'

const IMAGE_BACKGROUNDS: ImageBackgroundKind[] = ['transparent', 'photo']

interface Props {
  templateId: ShareTemplateId;
  settings: TrailRecapSettings;
  backgroundImage: BackgroundImageState;
  frame: PhotoFrame;
  onChange: (patch: Partial<TrailRecapSettings>) => void;
}

export function ImageSettings({ templateId, settings, backgroundImage, frame, onChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')

  return (
    <>
      <ShareTitleControls
        showTitle={settings.showTitle}
        titleText={settings.titleText}
        onShowTitleChange={showTitle => onChange({ showTitle })}
        onTitleTextChange={titleText => onChange({ titleText })}
      />
      <ShareOptionRow label={t('color')}>
        <ShareColorPicker
          value={settings.color}
          onChange={color => onChange({ color })}
        />
      </ShareOptionRow>
      <ShareOptionRow label={t('textColor')}>
        <ShareTextColorPicker
          value={settings.textColor}
          onChange={textColor => onChange({ textColor })}
        />
      </ShareOptionRow>
      <BackgroundControls
        options={IMAGE_BACKGROUNDS}
        value={settings.imageBackground}
        photoValue="photo"
        background={backgroundImage}
        frame={frame}
        onChange={imageBackground => onChange({ imageBackground })}
      />
      {drawsStatLabels(templateId) && (
        <InterfaceLanguageLabelsCheckbox
          checked={settings.labelsInInterfaceLanguage}
          onChange={labelsInInterfaceLanguage => onChange({ labelsInInterfaceLanguage })}
        />
      )}
      <Text
        size="xs"
        c="dimmed"
      >{t(settings.imageBackground === 'photo' ? 'hintPhoto' : 'hint')}</Text>
    </>
  )
}
