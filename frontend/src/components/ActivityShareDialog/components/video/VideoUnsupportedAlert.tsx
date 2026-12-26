'use client'

import { Alert } from '@mantine/core'
import { useTranslations } from 'next-intl'
import type { ShareVideoCapability, VideoTemplate } from '@/lib/shareVideo/types'

const UNSUPPORTED_REASON_KEYS = {
  'insecure-context': 'insecureContext',
  'no-webcodecs': 'noWebCodecs',
  'config-unsupported': 'configUnsupported',
} as const

interface Props {
  capability: Exclude<ShareVideoCapability, 'supported'>;
  template: VideoTemplate;
}

/** Why this browser cannot create the video. */
export function VideoUnsupportedAlert({ capability, template }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  const reasonKey = UNSUPPORTED_REASON_KEYS[capability]

  return (
    <Alert
      color="yellow"
      title={t(`video.unsupported.${reasonKey}.title`)}
    >
      {t(`video.unsupported.${reasonKey}.message`, {
        width: template.size.width,
        height: template.size.height,
      })}
    </Alert>
  )
}
