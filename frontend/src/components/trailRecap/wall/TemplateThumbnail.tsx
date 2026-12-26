'use client'

import type { BackgroundPhoto } from '@/components/ActivityShareDialog/useBackgroundImage'
import type { ShareLabels, ShareRenderData } from '@/lib/shareImage/types'
import { isVideoTemplateId, type TrailRecapTemplateId } from '@/lib/trailRecap/templates'
import type { TrailRecapSettings } from '@/store/trailRecap/trailRecapSlice'
import { ImageThumbnail } from './ImageThumbnail'
import { VideoThumbnail } from './VideoThumbnail'

interface Props {
  templateId: TrailRecapTemplateId;
  data: ShareRenderData;
  labels: ShareLabels;
  settings: TrailRecapSettings;
  photo: BackgroundPhoto | null;
  title: string | null;
  fontsKey: string;
}

/** Any template drawn small with the current settings. Mount it only once the fonts are loaded. */
export function TemplateThumbnail({ templateId, settings, photo, fontsKey, ...rest }: Props) {
  return isVideoTemplateId(templateId)
    ? (
      <VideoThumbnail
        {...rest}
        templateId={templateId}
        settings={settings}
        photo={photo}
        fontsKey={fontsKey}
      />
    )
    : (
      <ImageThumbnail
        {...rest}
        templateId={templateId}
        color={settings.color}
        textColor={settings.textColor}
        photo={settings.imageBackground === 'photo' ? photo : null}
      />
    )
}
