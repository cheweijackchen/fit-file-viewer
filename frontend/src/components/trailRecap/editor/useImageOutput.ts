'use client'

import type { BackgroundPhoto } from '@/components/ActivityShareDialog/useBackgroundImage'
import { useShareExport } from '@/components/ActivityShareDialog/useShareExport'
import { useSharePreparation } from '@/components/ActivityShareDialog/useSharePreparation'
import type { ShareLabels, ShareRenderData, ShareTemplateId } from '@/lib/shareImage/types'
import type { TrailRecapSettings } from '@/store/trailRecap/trailRecapSlice'

interface Params {
  /** Null while a video template is shown. */
  templateId: ShareTemplateId | null;
  data: ShareRenderData;
  labels: ShareLabels;
  settings: TrailRecapSettings;
  photo: BackgroundPhoto | null;
  title: string | null;
  liveTitle: string | null;
}

/** The full-size PNG of the shown image template, kept ready to download, share or copy. */
export function useImageOutput({ templateId, data, labels, settings, photo, title, liveTitle }: Params) {
  const { canShare, canCopy, createFile, setFile, handleDownload, handleShare, handleCopy } = useShareExport(data.stats.activityName)
  const { preparing, failed, retry } = useSharePreparation({
    data,
    template: templateId,
    color: settings.color,
    textColor: settings.textColor,
    labels,
    photo: settings.imageBackground === 'photo' ? photo : null,
    title,
    liveTitle,
    createFile,
    setFile,
  })
  // After a failure there is no file; the next press tries again.
  const orRetry = (action: () => void) => (failed ? retry : action)

  return {
    preparing,
    canShare,
    canCopy,
    download: orRetry(handleDownload),
    share: orRetry(handleShare),
    copy: orRetry(handleCopy),
  }
}

export type ImageOutput = ReturnType<typeof useImageOutput>
