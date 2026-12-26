'use client'

import { Loader } from '@mantine/core'
import { useTranslations } from 'next-intl'

export function PlanLoading() {
  const t = useTranslations('hiking-trail-planner')

  return (
    <div className="flex justify-center py-32">
      <Loader
        role="status"
        aria-label={t('planDetail.loading')}
      />
    </div>
  )
}
