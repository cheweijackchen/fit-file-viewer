'use client'

import { Alert } from '@mantine/core'
import { useTranslations } from 'next-intl'
import type { HiddenReason } from '@/lib/trailRecap/templates'

interface Props {
  count: number;
  reasons: HiddenReason[];
}

/** Says why some templates are not on the wall. */
export function HiddenTemplatesNotice({ count, reasons }: Props) {
  const t = useTranslations('trail-recap.wall.hidden')
  if (count === 0) {
    return null
  }
  const key = reasons.length > 1 ? 'both' : (reasons[0] ?? 'other')

  return (
    <Alert
      role="note"
      color="gray"
      className="shrink-0"
    >
      {t(key, { count })}
    </Alert>
  )
}
