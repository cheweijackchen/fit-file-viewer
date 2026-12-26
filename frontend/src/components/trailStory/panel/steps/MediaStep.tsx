'use client'

import { IconPhoto } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'

export function MediaStep() {
  const t = useTranslations('trail-story.media')

  return (
    <div className="flex flex-col items-center gap-2 rounded-md bg-(--ts-inset) px-4 py-8 text-center">
      <IconPhoto
        aria-hidden
        size={32}
        stroke={1.6}
      />
      <span className="font-bold">{t('title')}</span>
      <span className="text-[13px] leading-relaxed text-(--ts-muted)">{t('text')}</span>
    </div>
  )
}
