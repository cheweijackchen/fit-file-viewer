'use client'

import { Text } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { buildFontSampleText } from '@/lib/shareImage/format'
import { resolveShareFonts } from '@/lib/shareImage/resolveStyle'
import type { ShareLabels, ShareRenderData, ShareTextColorId } from '@/lib/shareImage/types'
import { getAvailableStatKeys, getDefaultStatKeys } from '@/lib/shareVideo/statSelection'
import { VIDEO_TEMPLATES } from '@/lib/shareVideo/templates'
import type {
  ShareStatKey,
  ShareVideoTemplateId,
  VideoBackground,
  VideoBackgroundKind,
  VideoTemplate,
} from '@/lib/shareVideo/types'
import { useBackgroundImage } from '../../useBackgroundImage'
import { useShareExport } from '../../useShareExport'
import { useShareFontsReady } from '../../useShareFontsReady'
import type { ShareSettings } from '../../useShareSettings'
import { useVideoExport } from '../../useVideoExport'
import { useVideoRenderers } from '../../useVideoRenderers'
import { ShareColorPicker } from '../ShareColorPicker'
import { ShareOptionRow } from '../ShareOptionRow'
import { ShareTemplateCarousel } from '../ShareTemplateCarousel'
import { ShareTitleControls } from '../ShareTitleControls'
import { VideoBackgroundControls } from './VideoBackgroundControls'
import { VideoExportBar } from './VideoExportBar'
import { VideoPreview } from './VideoPreview'
import { VideoStatsPicker } from './VideoStatsPicker'
import { VideoTemplateSlide } from './VideoTemplateSlide'

const VIDEO_MIME_TYPE = 'video/mp4'

interface Props {
  data: ShareRenderData;
  labels: ShareLabels;
  settings: ShareSettings;
  templateIds: ShareVideoTemplateId[];
  template: VideoTemplate;
  onTemplateChange: (id: ShareVideoTemplateId) => void;
  onColorPickerOpenChange?: (opened: boolean) => void;
}

/** Options, live preview and export of the video templates. Any option change invalidates a created video. */
export function VideoShareEditor({ data, labels, settings, templateIds, template, onTemplateChange, onColorPickerOpenChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  const { color, setColor, textColor, setTextColor, title } = settings

  const [backgroundKind, setBackgroundKind] = useState<VideoBackgroundKind>('dark')
  const [selectedStats, setSelectedStats] = useState<ShareStatKey[]>(() => getDefaultStatKeys(data.stats))
  const backgroundImage = useBackgroundImage(template.size)
  const { image } = backgroundImage

  const availableStats = useMemo(() => getAvailableStatKeys(data.stats), [data])
  const statKeys = useMemo(() => {
    const valid = selectedStats.filter(key => availableStats.includes(key))
    return valid.length > 0 ? valid : getDefaultStatKeys(data.stats)
  }, [selectedStats, availableStats, data])

  const background = useMemo<VideoBackground>(() => {
    if (backgroundKind === 'image' && image) {
      return {
        kind: 'image',
        image: image.bitmap,
        imageWidth: image.width,
        imageHeight: image.height,
        transform: image.transform,
      }
    }
    return { kind: backgroundKind === 'light' ? 'light' : 'dark' }
  }, [backgroundKind, image])

  // Light → dark text, dark → white text; only a photo lets the user choose.
  const effectiveTextColor: ShareTextColorId = backgroundKind === 'light'
    ? 'black'
    : (backgroundKind === 'dark' ? 'white' : textColor)

  const fonts = useMemo(() => resolveShareFonts(), [])
  const fontsKey = useShareFontsReady(fonts, buildFontSampleText([title, ...Object.values(labels)]))
  const renderers = useVideoRenderers({
    templateIds,
    data,
    labels,
    color,
    textColor: effectiveTextColor,
    title,
    background,
    statKeys,
    fontsKey,
  })

  const { canShare, setFile, handleDownload, handleShare } =
    useShareExport(data.stats.activityName, VIDEO_MIME_TYPE)
  const exportRenderer = renderers?.[template.id] ?? null
  const { state, start, cancel } = useVideoExport({
    template,
    renderer: exportRenderer,
    activityName: data.stats.activityName,
    setFile,
  })
  const encoding = state.status === 'encoding'

  const carouselItems = useMemo(() => templateIds.map(id => ({
    id,
    landscape: VIDEO_TEMPLATES[id].size.width > VIDEO_TEMPLATES[id].size.height,
    label: t(`videoTemplates.${id}`),
  })), [templateIds, t])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] content-start gap-5 overflow-y-auto p-4">
        <ShareTemplateCarousel
          items={carouselItems}
          value={template.id}
          renderSlide={(id) => {
            const slideTemplate = VIDEO_TEMPLATES[id as ShareVideoTemplateId]
            return id === template.id
              ? (
                <VideoPreview
                  template={slideTemplate}
                  renderer={renderers?.[slideTemplate.id] ?? null}
                  paused={encoding}
                  onPan={backgroundKind === 'image' && image && !encoding ? backgroundImage.pan : undefined}
                />
              )
              : (
                <VideoTemplateSlide
                  template={slideTemplate}
                  renderer={renderers?.[slideTemplate.id] ?? null}
                />
              )
          }}
          onChange={id => onTemplateChange(id as ShareVideoTemplateId)}
        />

        <div className="grid gap-5 md:grid-cols-2">
          <div className="flex flex-col gap-5">
            <ShareTitleControls
              showTitle={settings.showTitle}
              titleText={settings.titleText}
              onShowTitleChange={settings.setShowTitle}
              onTitleTextChange={settings.setTitleText}
            />
            <VideoStatsPicker
              available={availableStats}
              selected={statKeys}
              labels={labels}
              onChange={setSelectedStats}
            />
          </div>
          <div className="flex flex-col gap-4">
            <ShareOptionRow label={t('color')}>
              <ShareColorPicker
                value={color}
                onChange={setColor}
                onOpenChange={onColorPickerOpenChange}
              />
            </ShareOptionRow>
            <VideoBackgroundControls
              kind={backgroundKind}
              hasImage={!!image}
              loadingImage={backgroundImage.loading}
              zoom={image?.transform.zoom ?? 1}
              textColor={textColor}
              onKindChange={setBackgroundKind}
              onImageSelect={file => void backgroundImage.loadFile(file)}
              onZoomChange={backgroundImage.setZoom}
              onReset={backgroundImage.resetTransform}
              onTextColorChange={setTextColor}
            />
          </div>
        </div>
        <Text
          size="xs"
          c="dimmed"
        >{t('video.hint')}</Text>
      </div>

      <VideoExportBar
        state={state}
        disabled={!exportRenderer}
        canShare={canShare}
        onCreate={start}
        onCancel={cancel}
        onDownload={handleDownload}
        onShare={handleShare}
      />
    </div>
  )
}
