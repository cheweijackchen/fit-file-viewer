'use client'

import Image from 'next/image'
import { useLocale, useTranslations } from 'next-intl'
import flyoverHudEn from '@/assets/photos/trail-recap/flyover-hud-en-US.webp'
import flyoverHudZh from '@/assets/photos/trail-recap/flyover-hud-zh-TW.webp'

/** A real frame of the HUD flyover video; its words follow the language. */
export function ShowcaseShot() {
  const t = useTranslations('trail-recap.upload')
  const locale = useLocale()

  return (
    <Image
      preload
      src={locale === 'zh-TW' ? flyoverHudZh : flyoverHudEn}
      alt={t('showcaseAlt')}
      className="h-full w-full object-cover"
      sizes="(min-width: 64em) 290px, 196px"
    />
  )
}
