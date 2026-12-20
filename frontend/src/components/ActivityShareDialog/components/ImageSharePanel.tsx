'use client'

import { Alert, SegmentedControl, Text } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { type ReactNode, useMemo, useState } from 'react'
import { getBackdropForText } from '@/lib/shareImage/color'
import { getAvailableTemplates, getTemplateSize } from '@/lib/shareImage/templates'
import {
  SHARE_TEMPLATE_IDS,
  type ShareLabels,
  type ShareRenderData,
  type ShareTemplateId,
  type ShareTextColorId,
} from '@/lib/shareImage/types'
import { useShareExport } from '../useShareExport'
import { useSharePreparation } from '../useSharePreparation'
import type { ShareSettings } from '../useShareSettings'
import { ShareActionBar } from './ShareActionBar'
import { ShareColorPicker } from './ShareColorPicker'
import { ShareEditorLayout } from './ShareEditorLayout'
import { ShareOptionRow } from './ShareOptionRow'
import type { PreviewBackdrop } from './SharePreview'
import { ShareTemplateCarousel } from './ShareTemplateCarousel'
import { ShareTemplateSlide } from './ShareTemplateSlide'
import { ShareTextColorPicker } from './ShareTextColorPicker'
import { ShareTitleControls } from './ShareTitleControls'

const MIN_TRACK_POINTS = 2
const MIN_ELEVATION_SAMPLES = 2

interface Props {
  data: ShareRenderData;
  labels: ShareLabels;
  settings: ShareSettings;
  modeToggle: ReactNode;
  onColorPickerOpenChange?: (opened: boolean) => void;
}

/** Static image templates (PNG with transparent background). */
export function ImageSharePanel({ data, labels, settings, modeToggle, onColorPickerOpenChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  const { color, textColor, setColor, setTextColor, title, liveTitle } = settings

  const [selectedTemplate, setSelectedTemplate] = useState<ShareTemplateId | null>(null)
  const [backdrop, setBackdrop] = useState<PreviewBackdrop>('checker')

  const availableTemplates = useMemo(() => getAvailableTemplates(SHARE_TEMPLATE_IDS, {
    track: data.trackPoints.length >= MIN_TRACK_POINTS,
    elevation: data.elevationSamples.length >= MIN_ELEVATION_SAMPLES,
    distance: data.stats.distanceKm > 0,
    stats: data.stats.distanceKm > 0 || data.stats.durationSec > 0,
  }), [data])

  const template = selectedTemplate && availableTemplates.includes(selectedTemplate)
    ? selectedTemplate
    : (availableTemplates[0] ?? null)

  const carouselItems = useMemo(() => availableTemplates.map((id) => {
    const { width, height } = getTemplateSize(id)
    return {
      id,
      landscape: width > height,
      label: t(`templates.${id}`) 
    }
  }), [availableTemplates, t])

  const { canShare, canCopy, createFile, setFile, handleDownload, handleShare, handleCopy } =
    useShareExport(data.stats.activityName)
  const { preparing, failed, retry } = useSharePreparation({
    data,
    template,
    color,
    textColor,
    labels,
    title,
    liveTitle,
    createFile,
    setFile,
  })

  // A solid preview backdrop follows the text color so the text stays visible;
  // the transparent (checker) backdrop is kept as is. The track color never affects it.
  function handleTextColorChange(next: ShareTextColorId) {
    setTextColor(next)
    setBackdrop(current => (current === 'checker' ? current : getBackdropForText(next)))
  }

  if (!template) {
    return (
      <div className="px-4 pb-4 max-md:pt-14">
        <Alert color="yellow">{t('noData')}</Alert>
      </div>
    )
  }

  return (
    <ShareEditorLayout
      headerLabel={carouselItems.find(item => item.id === template)?.label}
      headerAction={modeToggle}
      preview={(
        <ShareTemplateCarousel
          items={carouselItems}
          value={template}
          renderSlide={id => (
            <ShareTemplateSlide
              templateId={id as ShareTemplateId}
              data={data}
              color={color}
              textColor={textColor}
              labels={labels}
              title={title}
              backdrop={backdrop}
            />
          )}
          labelAction={modeToggle}
          onChange={id => setSelectedTemplate(id as ShareTemplateId)}
        />
      )}
      controls={(
        <>
          <div className="grid gap-5 md:grid-cols-2">
            <ShareTitleControls
              showTitle={settings.showTitle}
              titleText={settings.titleText}
              onShowTitleChange={settings.setShowTitle}
              onTitleTextChange={settings.setTitleText}
            />
            <div className="flex flex-col gap-4">
              <ShareOptionRow label={t('color')}>
                <ShareColorPicker
                  value={color}
                  onChange={setColor}
                  onOpenChange={onColorPickerOpenChange}
                />
              </ShareOptionRow>
              <ShareOptionRow label={t('textColor')}>
                <ShareTextColorPicker
                  value={textColor}
                  onChange={handleTextColorChange}
                />
              </ShareOptionRow>
              <ShareOptionRow label={t('backdrop')}>
                <SegmentedControl
                  size="xs"
                  value={backdrop}
                  data={(['dark', 'light', 'checker'] as const).map(id => ({
                    value: id,
                    label: t(`backdrops.${id}`) 
                  }))}
                  onChange={value => setBackdrop(value as PreviewBackdrop)}
                />
              </ShareOptionRow>
            </div>
          </div>
          <Text
            size="xs"
            c="dimmed"
          >{t('hint')}</Text>
        </>
      )}
      actions={(
        <ShareActionBar
          preparing={preparing}
          failed={failed}
          canShare={canShare}
          canCopy={canCopy}
          onDownload={handleDownload}
          onShare={handleShare}
          onCopy={handleCopy}
          onRetry={retry}
        />
      )}
    />
  )
}
