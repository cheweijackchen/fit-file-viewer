'use client'

import { useTranslations } from 'next-intl'
import { isVideoTemplateId, type TrailRecapTemplateId } from '@/lib/trailRecap/templates'

/** A template's name, as the viewer's share dialog calls it. */
export function useTemplateName() {
  const t = useTranslations('fit-file-viewer.share')
  return (id: TrailRecapTemplateId) => (isVideoTemplateId(id) ? t(`videoTemplates.${id}`) : t(`templates.${id}`))
}
