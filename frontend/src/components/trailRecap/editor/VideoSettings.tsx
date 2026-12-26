'use client'

import { Text } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { type ReactNode, useMemo } from 'react'
import { BackgroundControls } from '@/components/ActivityShareDialog/components/background/BackgroundControls'
import { ShareColorPicker } from '@/components/ActivityShareDialog/components/ShareColorPicker'
import { ShareOptionRow } from '@/components/ActivityShareDialog/components/ShareOptionRow'
import { ShareTextColorPicker } from '@/components/ActivityShareDialog/components/ShareTextColorPicker'
import { ShareTitleControls } from '@/components/ActivityShareDialog/components/ShareTitleControls'
import { VideoDurationControls } from '@/components/ActivityShareDialog/components/video/VideoDurationControls'
import { VideoStatsPicker } from '@/components/ActivityShareDialog/components/video/VideoStatsPicker'
import type { BackgroundImageState } from '@/components/ActivityShareDialog/useBackgroundImage'
import { InterfaceLanguageLabelsCheckbox } from '@/components/shareLabels/InterfaceLanguageLabelsCheckbox'
import type { ShareLabels, ShareRenderData } from '@/lib/shareImage/types'
import { drawsStatLabels } from '@/lib/shareLabels/labelledTemplates'
import { getAvailableStatKeys, limitStatKeys } from '@/lib/shareVideo/statSelection'
import type { StatsOffsetBounds, VideoBackgroundKind, VideoTemplate } from '@/lib/shareVideo/types'
import type { TrailRecapSettings } from '@/store/trailRecap/trailRecapSlice'
import { VideoPlacementSettings } from './VideoPlacementSettings'

const VIDEO_BACKGROUNDS: VideoBackgroundKind[] = ['light', 'dark', 'image']

interface Props {
  template: VideoTemplate;
  data: ShareRenderData;
  /** Names of the stats to choose from. */
  labels: ShareLabels;
  settings: TrailRecapSettings;
  backgroundImage: BackgroundImageState;
  durationMs: number;
  statsBounds: StatsOffsetBounds | null;
  /** Right below the camera distance, where the template offers it. */
  cameraFooter?: ReactNode;
  onChange: (patch: Partial<TrailRecapSettings>) => void;
}

/** What each template offers follows from its definition. */
export function VideoSettings({ template, data, labels, settings, backgroundImage, durationMs, statsBounds, cameraFooter, onChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  const availableStats = useMemo(() => getAvailableStatKeys(data.stats), [data])

  return (
    <>
      <VideoDurationControls
        template={template}
        durationMs={durationMs}
        onChange={ms => onChange({
          durations: {
            ...settings.durations,
            [template.id]: ms,
          },
        })}
      />
      {template.showsText && (
        <ShareTitleControls
          showTitle={settings.showTitle}
          titleText={settings.titleText}
          onShowTitleChange={showTitle => onChange({ showTitle })}
          onTitleTextChange={titleText => onChange({ titleText })}
        />
      )}
      <ShareOptionRow label={t('color')}>
        <ShareColorPicker
          value={settings.color}
          onChange={color => onChange({ color })}
        />
      </ShareOptionRow>
      {/* Light / dark pick the text color automatically; only a photo lets the user choose. */}
      {template.supportsBackground && settings.videoBackground === 'image' && template.showsText && (
        <ShareOptionRow label={t('textColor')}>
          <ShareTextColorPicker
            value={settings.textColor}
            onChange={textColor => onChange({ textColor })}
          />
        </ShareOptionRow>
      )}
      {template.supportsBackground && (
        <BackgroundControls
          options={VIDEO_BACKGROUNDS}
          value={settings.videoBackground}
          photoValue="image"
          background={backgroundImage}
          frame={template.size}
          onChange={videoBackground => onChange({ videoBackground })}
        />
      )}
      {template.maxStats !== undefined && (
        <VideoStatsPicker
          available={availableStats}
          selected={limitStatKeys(settings.statKeys, template.maxStats)}
          labels={labels}
          max={template.maxStats}
          onChange={statKeys => onChange({ statKeys })}
        />
      )}
      {drawsStatLabels(template.id) && (
        <InterfaceLanguageLabelsCheckbox
          checked={settings.labelsInInterfaceLanguage}
          onChange={labelsInInterfaceLanguage => onChange({ labelsInInterfaceLanguage })}
        />
      )}
      <VideoPlacementSettings
        template={template}
        settings={settings}
        statsBounds={statsBounds}
        cameraFooter={cameraFooter}
        onChange={onChange}
      />
      <Text
        size="xs"
        c="dimmed"
      >{t('video.hint')}</Text>
    </>
  )
}
