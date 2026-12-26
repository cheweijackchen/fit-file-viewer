'use client'

import { useLocale } from 'next-intl'

/** Drawn labels are English already there, so there is no language to choose. */
export function useIsEnglishInterface(): boolean {
  return useLocale().startsWith('en')
}
