'use client'

import { useTranslations } from 'next-intl'
import { Field } from '../Field'

export function MapStep() {
  const t = useTranslations('trail-story.map')

  return (
    <div className="flex flex-col gap-6">
      <Field label={t('current')}>
        <div className="rounded-md bg-(--ts-inset) p-4 text-sm font-semibold">{t('fixed')}</div>
      </Field>
      <div className="text-xs leading-relaxed text-(--ts-muted)">{t('comingSoon')}</div>
    </div>
  )
}
