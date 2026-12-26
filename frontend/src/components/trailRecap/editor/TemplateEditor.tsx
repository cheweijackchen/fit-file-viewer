'use client'

import { useDebouncedValue } from '@mantine/hooks'
import { useTranslations } from 'next-intl'
import { type RefObject, useImperativeHandle, useMemo } from 'react'
import { ShareTemplateSlide } from '@/components/ActivityShareDialog/components/ShareTemplateSlide'
import type { BackgroundImageState, BackgroundPhoto } from '@/components/ActivityShareDialog/useBackgroundImage'
import { useDrawnShareLabels, useShareLabels } from '@/components/ActivityShareDialog/useShareLabels'
import { useTrailStoryFontsReady } from '@/hooks/trailStory/useTrailStoryFontsReady'
import { buildFontSampleText } from '@/lib/shareImage/format'
import { resolveShareFonts } from '@/lib/shareImage/resolveStyle'
import type { ShareRenderData } from '@/lib/shareImage/types'
import type { PreviewPoint, PreviewSize } from '@/lib/shareVideo/types'
import { resolveTitle } from '@/lib/trailRecap/look'
import { getTemplateKind, getWallTemplateSize, isVideoTemplateId, type TrailRecapTemplateId } from '@/lib/trailRecap/templates'
import { isTrailStoryTemplateId } from '@/lib/trailRecap/toTrailStory'
import type { TrailRecapSettings } from '@/store/trailRecap/trailRecapSlice'
import { useTrailRecapActions } from '@/store/trailRecap/useTrailRecapStore'
import { ColumnLayout } from './ColumnLayout'
import { ImageActions } from './ImageActions'
import { ImageSettings } from './ImageSettings'
import type { EditorLayoutProps, EditorView } from './layoutProps'
import { LiveVideo } from './LiveVideo'
import { PhoneLayout } from './PhoneLayout'
import { Playbar } from './Playbar'
import { TrailStoryLink } from './TrailStoryLink'
import { useImageOutput } from './useImageOutput'
import { useVideoOutput } from './useVideoOutput'
import { VideoActions } from './VideoActions'
import { VideoSettings } from './VideoSettings'
import { useTemplateName } from '../useTemplateName'
import { TemplateThumbnail } from '../wall/TemplateThumbnail'

const TITLE_DEBOUNCE_MS = 300

interface Props {
  /** Beside the wall (desktop) instead of over it. */
  sideBySide: boolean;
  data: ShareRenderData;
  settings: TrailRecapSettings;
  backgroundImage: BackgroundImageState;
  /** The photo once it settled, for the templates beside the shown one. */
  settledPhoto: BackgroundPhoto | null;
  templateId: TrailRecapTemplateId;
  /** The templates to step through on phones. */
  templateIds: TrailRecapTemplateId[];
  /** Plays a video preview without pressing play. */
  autoPlay?: boolean;
  adjusting: boolean;
  onAdjustingChange: (adjusting: boolean) => void;
  onTemplateChange: (templateId: TrailRecapTemplateId) => void;
  onMake: () => void;
  onClose: () => void;
  /** Filled with the step back inside the editor; false = nothing left to step out of. */
  backRef?: RefObject<(() => boolean) | null>;
}

/**
 * One template from preview to file: live picture, settings and output. Both kinds of output live here, above the
 * layouts, so neither another template nor a turned tablet loses the position or a video being made.
 */
export function TemplateEditor({
  sideBySide, data, settings, backgroundImage, settledPhoto, templateId, templateIds, autoPlay = false, adjusting,
  onAdjustingChange, onTemplateChange, onMake, onClose, backRef,
}: Props) {
  const t = useTranslations('trail-recap.preview')
  const templateName = useTemplateName()
  const { updateSettings } = useTrailRecapActions()
  const labels = useShareLabels()
  const drawnLabels = useDrawnShareLabels(settings.labelsInInterfaceLanguage)
  const { photo, pan, zoomAt } = backgroundImage

  const liveTitle = resolveTitle(settings)
  const [settledText] = useDebouncedValue(settings.titleText, TITLE_DEBOUNCE_MS)
  // Only typing is debounced; the switch applies at once.
  const title = resolveTitle({
    showTitle: settings.showTitle,
    titleText: settledText,
  })
  const fonts = useMemo(() => resolveShareFonts(), [])
  const { key: fontsKey, pending: fontsPending } = useTrailStoryFontsReady(fonts, buildFontSampleText([title, ...Object.values(drawnLabels)]))

  const imageId = isVideoTemplateId(templateId) ? null : templateId
  const videoId = isVideoTemplateId(templateId) ? templateId : null
  const shared = {
    data,
    labels: drawnLabels,
    settings,
    photo,
    title,
    liveTitle,
  }
  const image = useImageOutput({
    ...shared,
    templateId: imageId,
  })
  const video = useVideoOutput({
    ...shared,
    templateId: videoId,
    fontsKey,
    fontsPending,
    autoPlay,
  })

  const view: EditorView = video.making ? 'making' : (adjusting ? 'adjust' : (video.done ? 'done' : 'preview'))
  // The browser's Back on phones: out of the settings first, then out of a finished video.
  useImperativeHandle(backRef, () => () => {
    if (adjusting) {
      onAdjustingChange(false)
      return true
    }
    if (video.done) {
      video.dismiss()
      return true
    }
    return false
  })

  const openAdjust = () => onAdjustingChange(true)
  // Desktop has its own button beside the template name.
  const actionsAdjust = sideBySide ? undefined : openAdjust

  const frame = getWallTemplateSize(templateId)
  const photoShown = !!photo && (imageId ? settings.imageBackground === 'photo' : !!video.template?.supportsBackground && settings.videoBackground === 'image')
  // On phones a drag changes the template unless the settings are open.
  const gestures = photoShown && view !== 'making' && (sideBySide || adjusting)
    ? {
      onPan: (deltaX: number, deltaY: number, previewSize: PreviewSize) => pan(deltaX, deltaY, previewSize, frame),
      onZoom: (scale: number, anchor: PreviewPoint, previewSize: PreviewSize) => zoomAt(scale, anchor, previewSize, frame),
    }
    : {}

  const layout: EditorLayoutProps = {
    view,
    templateId,
    templateName: templateName(templateId),
    live: imageId
      ? (
        <ShareTemplateSlide
          key={imageId}
          selected
          templateId={imageId}
          data={data}
          color={settings.color}
          textColor={settings.textColor}
          labels={drawnLabels}
          title={title}
          backdrop="checker"
          photo={photoShown ? photo : null}
          {...gestures}
        />
      )
      : video.template && (
        <LiveVideo
          key={videoId}
          template={video.template}
          output={video}
          {...gestures}
        />
      ),
    playbar: videoId && !video.making && (
      <Playbar
        playhead={video.playhead}
        durationMs={video.renderer?.durationMs ?? video.durationMs}
      />
    ),
    settings: imageId
      ? (
        <ImageSettings
          templateId={imageId}
          settings={settings}
          backgroundImage={backgroundImage}
          frame={frame}
          onChange={updateSettings}
        />
      )
      : video.template && (
        <>
          <VideoSettings
            template={video.template}
            data={data}
            labels={labels}
            settings={settings}
            backgroundImage={backgroundImage}
            durationMs={video.durationMs}
            statsBounds={video.statsBounds}
            onChange={(patch) => {
              updateSettings(patch)
              if (patch.cameraDistance) {
                video.playhead.showOnTheWay(video.durationMs)
              }
            }}
          />
          {/* Trail Story has the map templates only. Last among the settings: at the bottom when they are few. */}
          {videoId && getTemplateKind(videoId) === 'video3d' && isTrailStoryTemplateId(videoId) && (
            <div className="mt-auto flex shrink-0 justify-end">
              <TrailStoryLink templateId={videoId} />
            </div>
          )}
        </>
      ),
    actions: imageId
      ? (
        <ImageActions
          output={image}
          onAdjust={actionsAdjust}
        />
      )
      : (
        <VideoActions
          output={{
            ...video,
            make() {
              onMake()
              video.make()
            },
          }}
          onAdjust={actionsAdjust}
          onFinish={sideBySide ? undefined : onClose}
        />
      ),
    onAdjust: openAdjust,
    onAdjustDone: () => onAdjustingChange(false),
  }

  return (
    <>
      {/* Both layouts move the visible name around, so the change is announced from here. */}
      <div
        aria-live="polite"
        className="sr-only"
      >
        {layout.templateName}
      </div>
      <div
        role="status"
        className="sr-only"
      >
        {view === 'making' && t('making')}
        {view === 'done' && t('made')}
      </div>
      {sideBySide
        ? <ColumnLayout {...layout} />
        : (
          <PhoneLayout
            {...layout}
            templateIds={templateIds}
            renderNeighbour={id => fontsKey !== null && (
              <TemplateThumbnail
                templateId={id}
                data={data}
                labels={labels}
                settings={settings}
                photo={settledPhoto}
                title={title}
                fontsKey={fontsKey}
              />
            )}
            onTemplateChange={onTemplateChange}
            onBack={view === 'done' ? video.dismiss : onClose}
          />
        )}
    </>
  )
}
