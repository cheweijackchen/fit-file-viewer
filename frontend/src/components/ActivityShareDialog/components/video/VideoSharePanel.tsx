'use client'

import { Alert, Loader } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { type ReactNode, useMemo, useState } from 'react'
import type { ShareLabels, ShareRenderData } from '@/lib/shareImage/types'
import { getAvailableVideoTemplates, VIDEO_TEMPLATES } from '@/lib/shareVideo/templates'
import type { ShareVideoTemplateId } from '@/lib/shareVideo/types'
import { VideoShareEditor } from './VideoShareEditor'
import type { BackgroundImageState } from '../../useBackgroundImage'
import type { ShareSettings } from '../../useShareSettings'
import { useVideoCapability } from '../../useVideoCapability'

interface Props {
  data: ShareRenderData;
  labels: ShareLabels;
  settings: ShareSettings;
  modeToggle: ReactNode;
  backgroundImage: BackgroundImageState;
  onColorPickerOpenChange?: (opened: boolean) => void;
}

const UNSUPPORTED_REASON_KEYS = {
  'insecure-context': 'insecureContext',
  'no-webcodecs': 'noWebCodecs',
  'config-unsupported': 'configUnsupported',
} as const

/** Video mode: picks the template and gates the editor on browser encoding support. */
export function VideoSharePanel({ data, labels, settings, modeToggle, backgroundImage, onColorPickerOpenChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  const templateIds = useMemo(() => getAvailableVideoTemplates(data), [data])
  const [selectedId, setSelectedId] = useState<ShareVideoTemplateId | null>(null)
  const templateId = selectedId && templateIds.includes(selectedId) ? selectedId : (templateIds[0] ?? null)
  const template = templateId ? VIDEO_TEMPLATES[templateId] : null
  const capability = useVideoCapability(template)

  if (!template) {
    return (
      <div className="flex flex-col gap-3 px-4 pb-4 max-md:pt-14">
        <Alert color="yellow">{t('video.noTrack')}</Alert>
        <div className="flex justify-end">{modeToggle}</div>
      </div>
    )
  }

  if (capability === null) {
    return (
      <div className="flex flex-1 flex-col px-4 pb-4 max-md:pt-14">
        <div className="flex flex-1 items-center justify-center p-4">
          <Loader
            aria-label={t('video.checking')}
          />
        </div>
        <div className="flex justify-end">{modeToggle}</div>
      </div>
    )
  }

  if (capability !== 'supported') {
    const reasonKey = UNSUPPORTED_REASON_KEYS[capability]
    return (
      <div className="flex flex-col gap-3 px-4 pb-4 max-md:pt-14">
        <Alert
          color="yellow"
          title={t(`video.unsupported.${reasonKey}.title`)}
        >
          {t(`video.unsupported.${reasonKey}.message`, {
            width: template.size.width,
            height: template.size.height,
          })}
        </Alert>
        <div className="flex justify-end">{modeToggle}</div>
      </div>
    )
  }

  return (
    <VideoShareEditor
      data={data}
      labels={labels}
      settings={settings}
      modeToggle={modeToggle}
      backgroundImage={backgroundImage}
      templateIds={templateIds}
      template={template}
      onTemplateChange={setSelectedId}
      onColorPickerOpenChange={onColorPickerOpenChange}
    />
  )
}
