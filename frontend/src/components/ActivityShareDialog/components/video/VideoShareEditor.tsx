'use client'

import { Slider, Text } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { type ReactNode, useMemo, useState } from 'react'
import { buildFontSampleText } from '@/lib/shareImage/format'
import { resolveShareFonts } from '@/lib/shareImage/resolveStyle'
import type { ShareLabels, ShareRenderData, ShareTextColorId } from '@/lib/shareImage/types'
import { getAvailableStatKeys, getDefaultStatKeys, limitStatKeys } from '@/lib/shareVideo/statSelection'
import { applyStatsPlacement, chooseStatsArrangement, chooseStatsPosition, resolveStatsOffset, resolveStatsPlacementChoice, type StatsPlacementChoice } from '@/lib/shareVideo/statsPosition'
import { VIDEO_TEMPLATES } from '@/lib/shareVideo/templates'
import type {
  FlyoverCameraDistance,
  ShareStatKey,
  ShareVideoTemplateId,
  StatsOffset,
  VideoBackground,
  VideoBackgroundKind,
  VideoTemplate,
  VideoTrackPosition,
} from '@/lib/shareVideo/types'
import type { BackgroundImageState } from '../../useBackgroundImage'
import { useShareExport } from '../../useShareExport'
import { useShareFontsReady } from '../../useShareFontsReady'
import type { ShareSettings } from '../../useShareSettings'
import { useVideoExport } from '../../useVideoExport'
import { useVideoRenderers } from '../../useVideoRenderers'
import { BackgroundControls } from '../background/BackgroundControls'
import { ShareColorPicker } from '../ShareColorPicker'
import { ShareEditorLayout } from '../ShareEditorLayout'
import { ShareLockedRegion } from '../ShareLockedRegion'
import { ShareOptionRow } from '../ShareOptionRow'
import { ShareTemplateCarousel } from '../ShareTemplateCarousel'
import { ShareTextColorPicker } from '../ShareTextColorPicker'
import { ShareTitleControls } from '../ShareTitleControls'
import { VideoCameraDistanceControls } from './VideoCameraDistanceControls'
import { VideoExportBar } from './VideoExportBar'
import { VideoPreview } from './VideoPreview'
import { VideoStatsPicker } from './VideoStatsPicker'
import { VideoStatsPositionControls } from './VideoStatsPositionControls'
import { VideoTemplateSlide } from './VideoTemplateSlide'
import { VideoTrackPositionControls } from './VideoTrackPositionControls'

const VIDEO_MIME_TYPE = 'video/mp4'
const DURATION_MARK_SECONDS = [6, 10, 20, 30]
const VIDEO_BACKGROUNDS: VideoBackgroundKind[] = ['light', 'dark', 'image']

interface Props {
  data: ShareRenderData;
  labels: ShareLabels;
  settings: ShareSettings;
  modeToggle: ReactNode;
  backgroundImage: BackgroundImageState;
  templateIds: ShareVideoTemplateId[];
  template: VideoTemplate;
  onTemplateChange: (id: ShareVideoTemplateId) => void;
  onColorPickerOpenChange?: (opened: boolean) => void;
}

/** Options, live preview and export of the video templates. Any option change invalidates a created video. */
export function VideoShareEditor({ data, labels, settings, modeToggle, backgroundImage, templateIds, template, onTemplateChange, onColorPickerOpenChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  const { color, setColor, textColor, setTextColor, title, videoBackground: backgroundKind, setVideoBackground } = settings

  const [trackPosition, setTrackPosition] = useState<VideoTrackPosition>('center')
  const [cameraDistance, setCameraDistance] = useState<FlyoverCameraDistance>('standard')
  // Templates have different position choices, so each remembers its own.
  const [statsPlacements, setStatsPlacements] = useState<Partial<Record<ShareVideoTemplateId, StatsPlacementChoice>>>({})
  const [statsOffsets, setStatsOffsets] = useState<Partial<Record<ShareVideoTemplateId, StatsOffset>>>({})
  const [selectedStats, setSelectedStats] = useState<ShareStatKey[]>(() => getDefaultStatKeys(data.stats))
  // Each template remembers its own length. `draft` follows the slider live; renderers are rebuilt only for the released value.
  const [chosenDurations, setChosenDurations] = useState<Partial<Record<ShareVideoTemplateId, number>>>({})
  const [draft, setDraft] = useState<{ id: ShareVideoTemplateId; ms: number; } | null>(null)
  const durations = useMemo(() => Object.fromEntries(templateIds.map(id => [
    id,
    chosenDurations[id] ?? VIDEO_TEMPLATES[id].defaultDurationMs?.(data) ?? VIDEO_TEMPLATES[id].duration.defaultMs,
  ])) as Record<ShareVideoTemplateId, number>, [templateIds, chosenDurations, data])
  const durationMs = durations[template.id]
  const draftMs = draft?.id === template.id ? draft.ms : durationMs
  const statsLayouts = template.statsLayouts
  const statsPlacement = statsLayouts ? resolveStatsPlacementChoice(statsLayouts, statsPlacements[template.id]) : undefined
  const { photo } = backgroundImage

  const availableStats = useMemo(() => getAvailableStatKeys(data.stats), [data])
  const statKeys = useMemo(() => {
    const valid = selectedStats.filter(key => availableStats.includes(key))
    return valid.length > 0 ? valid : getDefaultStatKeys(data.stats)
  }, [selectedStats, availableStats, data])

  const background = useMemo<VideoBackground>(() => {
    if (backgroundKind === 'image' && photo) {
      return {
        kind: 'image',
        ...photo,
      }
    }
    return { kind: backgroundKind === 'light' ? 'light' : 'dark' }
  }, [backgroundKind, photo])

  // Light → dark text, dark → white text; only a photo lets the user choose.
  const effectiveTextColor: ShareTextColorId = backgroundKind === 'light'
    ? 'black'
    : (backgroundKind === 'dark' ? 'white' : textColor)

  const fonts = useMemo(() => resolveShareFonts(), [])
  const fontsKey = useShareFontsReady(fonts, buildFontSampleText([title, ...Object.values(labels)]))
  const { renderers, statsBounds } = useVideoRenderers({
    templateIds,
    data,
    labels,
    color,
    textColor: effectiveTextColor,
    title,
    background,
    statKeys,
    durations,
    trackPosition,
    cameraDistance,
    statsPlacements,
    statsOffsets,
    fontsKey,
  })

  // A new placement restarts that template's offset in the same update (the offset is relative to the old anchor).
  function handleStatsPlacementChange(next: StatsPlacementChoice | undefined) {
    const result = applyStatsPlacement(statsPlacements, statsOffsets, template.id, next)
    setStatsPlacements(result.placements)
    setStatsOffsets(result.offsets)
  }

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
  const photoAdjustable = template.supportsBackground && backgroundKind === 'image' && !!photo && !encoding

  // Everything that changes the output is locked while encoding (only Cancel in the action bar stays usable).
  const lockedModeToggle = (
    <ShareLockedRegion
      dim
      locked={encoding}
    >{modeToggle}</ShareLockedRegion>
  )

  const carouselItems = useMemo(() => templateIds.map(id => ({
    id,
    landscape: VIDEO_TEMPLATES[id].size.width > VIDEO_TEMPLATES[id].size.height,
    label: t(`videoTemplates.${id}`),
  })), [templateIds, t])

  return (
    <ShareEditorLayout
      headerLabel={carouselItems.find(item => item.id === template.id)?.label}
      headerAction={lockedModeToggle}
      preview={(
        <ShareLockedRegion
          locked={encoding}
          className="h-full"
        >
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
                    onPan={photoAdjustable
                      ? (deltaX, deltaY, previewSize) => backgroundImage.pan(deltaX, deltaY, previewSize, template.size)
                      : undefined}
                    onZoom={photoAdjustable
                      ? (scale, anchor, previewSize) => backgroundImage.zoomAt(scale, anchor, previewSize, template.size)
                      : undefined}
                  />
                )
                : (
                  <VideoTemplateSlide
                    template={slideTemplate}
                    renderer={renderers?.[slideTemplate.id] ?? null}
                  />
                )
            }}
            labelAction={lockedModeToggle}
            onChange={id => onTemplateChange(id as ShareVideoTemplateId)}
          />
        </ShareLockedRegion>
      )}
      controls={(
        <ShareLockedRegion
          dim
          locked={encoding}
          className="flex flex-col gap-5"
        >
          <div className="grid gap-5 md:grid-cols-2">
            <div className="flex flex-col gap-5">
              {template.showsText && (
                <ShareTitleControls
                  showTitle={settings.showTitle}
                  titleText={settings.titleText}
                  onShowTitleChange={settings.setShowTitle}
                  onTitleTextChange={settings.setTitleText}
                />
              )}
              {template.maxStats !== undefined && (
                <VideoStatsPicker
                  available={availableStats}
                  selected={limitStatKeys(statKeys, template.maxStats)}
                  labels={labels}
                  max={template.maxStats}
                  onChange={setSelectedStats}
                />
              )}
              {statsLayouts && statsPlacement && (
                <VideoStatsPositionControls
                  layouts={statsLayouts}
                  arrangement={statsPlacement.arrangement}
                  position={statsPlacement.position}
                  offset={resolveStatsOffset(statsOffsets[template.id])}
                  bounds={statsBounds?.[template.id] ?? null}
                  onArrangementChange={arrangement => handleStatsPlacementChange(
                    chooseStatsArrangement(statsLayouts, statsPlacements[template.id], arrangement),
                  )}
                  onPositionChange={position => handleStatsPlacementChange(
                    chooseStatsPosition(statsLayouts, statsPlacements[template.id], position),
                  )}
                  onOffsetChange={offset => setStatsOffsets(previous => ({
                    ...previous,
                    [template.id]: offset,
                  }))}
                />
              )}
              {template.supportsTrackPosition && (
                <VideoTrackPositionControls
                  value={trackPosition}
                  onChange={setTrackPosition}
                />
              )}
              {template.supportsCameraDistance && (
                <VideoCameraDistanceControls
                  value={cameraDistance}
                  onChange={setCameraDistance}
                />
              )}
            </div>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-3">
                  <Text
                    size="sm"
                    fw={500}
                  >{t('video.duration')}</Text>
                  <Text
                    size="sm"
                    c="dimmed"
                    className="tabular-nums"
                  >{t('video.durationValue', { seconds: draftMs / 1000 })}</Text>
                </div>
                <Slider
                  className="mb-5"
                  min={template.duration.minMs}
                  max={template.duration.maxMs}
                  step={template.duration.stepMs}
                  value={draftMs}
                  label={null}
                  marks={(template.duration.marksSeconds ?? DURATION_MARK_SECONDS).map(seconds => ({
                    value: seconds * 1000,
                    label: `${seconds}`,
                  }))}
                  thumbLabel={t('video.duration')}
                  onChange={ms => setDraft({
                    id: template.id,
                    ms 
                  })}
                  onChangeEnd={(ms) => {
                    setChosenDurations(previous => ({
                      ...previous,
                      [template.id]: ms 
                    }))
                    setDraft(null)
                  }}
                />
              </div>
              <ShareOptionRow label={t('color')}>
                <ShareColorPicker
                  value={color}
                  onChange={setColor}
                  onOpenChange={onColorPickerOpenChange}
                />
              </ShareOptionRow>
              {template.supportsBackground && (
                <BackgroundControls
                  options={VIDEO_BACKGROUNDS}
                  value={backgroundKind}
                  photoValue="image"
                  background={backgroundImage}
                  frame={template.size}
                  onChange={setVideoBackground}
                />
              )}
              {/* Light / dark pick the text color automatically; only a photo lets the user choose. */}
              {template.supportsBackground && backgroundKind === 'image' && template.showsText && (
                <ShareOptionRow label={t('textColor')}>
                  <ShareTextColorPicker
                    value={textColor}
                    onChange={setTextColor}
                  />
                </ShareOptionRow>
              )}
            </div>
          </div>
          <Text
            size="xs"
            c="dimmed"
          >{t('video.hint')}</Text>
        </ShareLockedRegion>
      )}
      actions={(
        <VideoExportBar
          state={state}
          disabled={!exportRenderer}
          canShare={canShare}
          onCreate={start}
          onCancel={cancel}
          onDownload={handleDownload}
          onShare={handleShare}
        />
      )}
    />
  )
}
