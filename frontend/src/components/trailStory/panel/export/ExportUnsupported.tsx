'use client'

import { Alert, Button } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import type { ShareVideoCapability } from '@/lib/shareVideo/types'

export function ExportUnsupported({ reason }: { reason: ShareVideoCapability | null; }) {
  const t = useTranslations('trail-story.export')

  return (
    <div className="flex flex-col gap-5">
      <Alert
        color="orange"
        role="alert"
        icon={<IconAlertTriangle />}
        title={t('unsupportedTitle')}
      >
        {reason === 'insecure-context' ? t('insecureText') : t('unsupportedText')}
      </Alert>
      <Button
        disabled
        size="md"
        className="h-13! shrink-0"
      >
        {t('start')}
      </Button>
    </div>
  )
}
