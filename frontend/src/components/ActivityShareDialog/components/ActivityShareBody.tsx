'use client'

import { Alert, SegmentedControl, Switch, Text, TextInput } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { getBackdropForText } from '@/lib/shareImage/color'
import {
  extractElevationSamples,
  extractShareStats,
  extractTrackPoints,
} from '@/lib/shareImage/extract'
import { getAvailableTemplates } from '@/lib/shareImage/templates'
import {
  SHARE_TEMPLATE_IDS,
  type ShareColor,
  type ShareLabels,
  type ShareRenderData,
  type ShareTemplateId,
  type ShareTextColorId,
} from '@/lib/shareImage/types'
import { useFitDataStore } from '@/store/app/useFitDataStore'
import { useShareExport } from '../useShareExport'
import { useSharePreparation } from '../useSharePreparation'
import { ShareActionBar } from './ShareActionBar'
import { ShareColorPicker } from './ShareColorPicker'
import type { PreviewBackdrop } from './SharePreview'
import { ShareTemplateCarousel } from './ShareTemplateCarousel'
import { ShareTemplateSlide } from './ShareTemplateSlide'
import { ShareTextColorPicker } from './ShareTextColorPicker'

const MIN_TRACK_POINTS = 2
const MIN_ELEVATION_SAMPLES = 2
const TITLE_DEBOUNCE_MS = 300

interface Props {
  onColorPickerOpenChange?: (opened: boolean) => void;
}

export function ActivityShareBody({ onColorPickerOpenChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  const fitData = useFitDataStore.use.fitData()
  const fileName = useFitDataStore.use.fileName()

  const [selectedTemplate, setSelectedTemplate] = useState<ShareTemplateId | null>(null)
  const [color, setColor] = useState<ShareColor>({
    kind: 'preset',
    id: 'brand' 
  })
  const [textColor, setTextColor] = useState<ShareTextColorId>('white')
  const [backdrop, setBackdrop] = useState<PreviewBackdrop>('checker')
  const [showTitle, setShowTitle] = useState(false)

  const defaultActivityName = t('defaultActivityName')
  const data = useMemo<ShareRenderData | null>(() => {
    if (!fitData) {
      return null
    }
    return {
      stats: extractShareStats(fitData, fileName, defaultActivityName),
      trackPoints: extractTrackPoints(fitData),
      elevationSamples: extractElevationSamples(fitData),
    }
  }, [fitData, fileName, defaultActivityName])

  // Only the text is debounced; the switch applies immediately.
  const [titleText, setTitleText] = useState(() => data?.stats.activityName ?? '')
  const [debouncedText] = useDebouncedValue(titleText.trim(), TITLE_DEBOUNCE_MS)
  const liveTitle = showTitle && titleText.trim() ? titleText.trim() : null
  const title = showTitle && debouncedText ? debouncedText : null

  const availableTemplates = useMemo(() => getAvailableTemplates(SHARE_TEMPLATE_IDS, {
    track: (data?.trackPoints.length ?? 0) >= MIN_TRACK_POINTS,
    elevation: (data?.elevationSamples.length ?? 0) >= MIN_ELEVATION_SAMPLES,
    distance: (data?.stats.distanceKm ?? 0) > 0,
    stats: !!data && (data.stats.distanceKm > 0 || data.stats.durationSec > 0),
  }), [data])

  const template = selectedTemplate && availableTemplates.includes(selectedTemplate)
    ? selectedTemplate
    : (availableTemplates[0] ?? null)

  const labels = useMemo<ShareLabels>(() => ({
    distance: t('labels.distance'),
    ascent: t('labels.ascent'),
    time: t('labels.time'),
    avgPace: t('labels.avgPace'),
    avgSpeed: t('labels.avgSpeed'),
    avgHeartRate: t('labels.avgHeartRate'),
    maxElevation: t('labels.maxElevation'),
  }), [t])

  const { canShare, canCopy, createFile, setFile, handleDownload, handleShare, handleCopy } =
    useShareExport(data?.stats.activityName ?? '')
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

  if (!data || !template) {
    return (
      <div className="p-4">
        <Alert color="yellow">{t('noData')}</Alert>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] content-start gap-5 overflow-y-auto p-4">
        <ShareTemplateCarousel
          templates={availableTemplates}
          value={template}
          renderSlide={id => (
            <ShareTemplateSlide
              templateId={id}
              data={data}
              color={color}
              textColor={textColor}
              labels={labels}
              title={title}
              backdrop={backdrop}
            />
          )}
          onChange={setSelectedTemplate}
        />

        <div className="grid gap-5 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Switch
              label={t('showTitle')}
              checked={showTitle}
              onChange={event => setShowTitle(event.currentTarget.checked)}
            />
            <TextInput
              aria-label={t('titleInput')}
              placeholder={t('titlePlaceholder')}
              value={titleText}
              disabled={!showTitle}
              onChange={event => setTitleText(event.currentTarget.value)}
            />
          </div>
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <Text
                size="sm"
                fw={500}
              >{t('color')}</Text>
              <ShareColorPicker
                value={color}
                onChange={setColor}
                onOpenChange={onColorPickerOpenChange}
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <Text
                size="sm"
                fw={500}
              >{t('textColor')}</Text>
              <ShareTextColorPicker
                value={textColor}
                onChange={handleTextColorChange}
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <Text
                size="sm"
                fw={500}
              >{t('backdrop')}</Text>
              <SegmentedControl
                size="xs"
                value={backdrop}
                data={(['dark', 'light', 'checker'] as const).map(id => ({
                  value: id,
                  label: t(`backdrops.${id}`) 
                }))}
                onChange={value => setBackdrop(value as PreviewBackdrop)}
              />
            </div>
          </div>
        </div>
        <Text
          size="xs"
          c="dimmed"
        >{t('hint')}</Text>
      </div>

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
    </div>
  )
}
