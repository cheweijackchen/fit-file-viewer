'use client'

import { Alert, SegmentedControl, Text } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { type ReactNode, useMemo, useState } from 'react'
import { InterfaceLanguageLabelsCheckbox } from '@/components/shareLabels/InterfaceLanguageLabelsCheckbox'
import { getBackdropForText } from '@/lib/shareImage/color'
import { getAvailableTemplates, getShareRequirements, getTemplateSize } from '@/lib/shareImage/templates'
import {
  SHARE_TEMPLATE_IDS,
  type ShareLabels,
  type ShareRenderData,
  type ShareTemplateId,
  type ShareTextColorId,
} from '@/lib/shareImage/types'
import { drawsStatLabels } from '@/lib/shareLabels/labelledTemplates'
import type { BackgroundImageState } from '../useBackgroundImage'
import { useShareExport } from '../useShareExport'
import { useSharePreparation } from '../useSharePreparation'
import type { ImageBackgroundKind, ShareSettings } from '../useShareSettings'
import { BackgroundControls } from './background/BackgroundControls'
import { ShareActionBar } from './ShareActionBar'
import { ShareColorPicker } from './ShareColorPicker'
import { ShareEditorLayout } from './ShareEditorLayout'
import { ShareOptionRow } from './ShareOptionRow'
import type { PreviewBackdrop } from './SharePreview'
import { ShareTemplateCarousel } from './ShareTemplateCarousel'
import { ShareTemplateSlide } from './ShareTemplateSlide'
import { ShareTextColorPicker } from './ShareTextColorPicker'
import { ShareTitleControls } from './ShareTitleControls'

const IMAGE_BACKGROUNDS: ImageBackgroundKind[] = ['transparent', 'photo']

interface Props {
  data: ShareRenderData;
  /** The words drawn on the image. */
  drawnLabels: ShareLabels;
  settings: ShareSettings;
  modeToggle: ReactNode;
  backgroundImage: BackgroundImageState;
  onColorPickerOpenChange?: (opened: boolean) => void;
}

/** Static image templates (PNG with transparent background). */
export function ImageSharePanel({ data, drawnLabels, settings, modeToggle, backgroundImage, onColorPickerOpenChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  const { color, textColor, setColor, setTextColor, title, liveTitle, imageBackground, setImageBackground } = settings
  const photo = imageBackground === 'photo' ? backgroundImage.photo : null

  const [selectedTemplate, setSelectedTemplate] = useState<ShareTemplateId | null>(null)
  const [backdrop, setBackdrop] = useState<PreviewBackdrop>('checker')

  const availableTemplates = useMemo(() => getAvailableTemplates(SHARE_TEMPLATE_IDS, getShareRequirements(data)), [data])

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
    labels: drawnLabels,
    photo,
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

  const frame = getTemplateSize(template)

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
              labels={drawnLabels}
              title={title}
              backdrop={backdrop}
              photo={photo}
              selected={id === template}
              onPan={id === template && photo
                ? (deltaX, deltaY, previewSize) => backgroundImage.pan(deltaX, deltaY, previewSize, frame)
                : undefined}
              onZoom={id === template && photo
                ? (scale, anchor, previewSize) => backgroundImage.zoomAt(scale, anchor, previewSize, frame)
                : undefined}
            />
          )}
          labelAction={modeToggle}
          onChange={id => setSelectedTemplate(id as ShareTemplateId)}
        />
      )}
      controls={(
        <>
          <div className="grid gap-5 md:grid-cols-2">
            <div className="flex flex-col gap-5">
              <ShareTitleControls
                showTitle={settings.showTitle}
                titleText={settings.titleText}
                onShowTitleChange={settings.setShowTitle}
                onTitleTextChange={settings.setTitleText}
              />
              {drawsStatLabels(template) && (
                <InterfaceLanguageLabelsCheckbox
                  checked={settings.labelsInInterfaceLanguage}
                  onChange={settings.setLabelsInInterfaceLanguage}
                />
              )}
            </div>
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
              <BackgroundControls
                options={IMAGE_BACKGROUNDS}
                value={imageBackground}
                photoValue="photo"
                background={backgroundImage}
                frame={frame}
                onChange={setImageBackground}
              />
              {imageBackground === 'transparent' && (
                <div className="flex flex-col gap-1">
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
                  <Text
                    size="xs"
                    c="dimmed"
                  >{t('backdropHint')}</Text>
                </div>
              )}
            </div>
          </div>
          <Text
            size="xs"
            c="dimmed"
          >{t(photo ? 'hintPhoto' : 'hint')}</Text>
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
