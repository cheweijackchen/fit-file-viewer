'use client'

import { Alert, Loader } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import type { ShareLabels, ShareRenderData } from '@/lib/shareImage/types'
import { getAvailableVideoTemplates, VIDEO_TEMPLATES } from '@/lib/shareVideo/templates'
import type { ShareVideoTemplateId } from '@/lib/shareVideo/types'
import { VideoShareEditor } from './VideoShareEditor'
import type { ShareSettings } from '../../useShareSettings'
import { useVideoCapability } from '../../useVideoCapability'

interface Props {
  data: ShareRenderData;
  labels: ShareLabels;
  settings: ShareSettings;
  onColorPickerOpenChange?: (opened: boolean) => void;
}

/** Video mode: picks the template and gates the editor on browser encoding support. */
export function VideoSharePanel({ data, labels, settings, onColorPickerOpenChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  const templateIds = useMemo(() => getAvailableVideoTemplates(data), [data])
  const [selectedId, setSelectedId] = useState<ShareVideoTemplateId | null>(null)
  const templateId = selectedId && templateIds.includes(selectedId) ? selectedId : (templateIds[0] ?? null)
  const template = templateId ? VIDEO_TEMPLATES[templateId] : null
  const supported = useVideoCapability(template)

  if (!template) {
    return (
      <div className="p-4">
        <Alert color="yellow">{t('video.noTrack')}</Alert>
      </div>
    )
  }

  if (supported === null) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <Loader
          aria-label={t('video.checking')}
        />
      </div>
    )
  }

  if (!supported) {
    return (
      <div className="p-4">
        <Alert
          color="yellow"
          title={t('video.unsupportedTitle')}
        >
          {t('video.unsupported')}
        </Alert>
      </div>
    )
  }

  return (
    <VideoShareEditor
      data={data}
      labels={labels}
      settings={settings}
      templateIds={templateIds}
      template={template}
      onTemplateChange={setSelectedId}
      onColorPickerOpenChange={onColorPickerOpenChange}
    />
  )
}
