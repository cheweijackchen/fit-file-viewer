'use client'

import Image from 'next/image'
import { useTranslations } from 'next-intl'
import flyoverHud from '@/assets/photos/trail-recap/flyover-hud.webp'

/** A real frame of the HUD flyover video, with the English labels that are drawn by default. */
export function ShowcaseShot() {
  const t = useTranslations('trail-recap.upload')

  return (
    <Image
      preload
      src={flyoverHud}
      alt={t('showcaseAlt')}
      className="h-full w-full object-cover"
      sizes="(min-width: 64em) 290px, 196px"
    />
  )
}
