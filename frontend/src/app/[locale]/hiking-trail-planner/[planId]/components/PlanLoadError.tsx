'use client'

import { Alert, Container } from '@mantine/core'
import { IconAlertCircle } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'

export function PlanLoadError() {
  const t = useTranslations('hiking-trail-planner')

  return (
    <Container
      size="sm"
      className="w-full py-32"
    >
      <Alert
        color="red"
        icon={<IconAlertCircle size={18} />}
        title={t('planDetail.loadError.title')}
      >
        {t('planDetail.loadError.description')}
      </Alert>
    </Container>
  )
}
