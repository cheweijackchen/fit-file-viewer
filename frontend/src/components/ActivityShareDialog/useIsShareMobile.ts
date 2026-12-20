'use client'

import { useMediaQuery } from '@mantine/hooks'

/** Phone-width layout of the share dialog: full-screen preview with a bottom sheet. */
export function useIsShareMobile(): boolean {
  return useMediaQuery('(max-width: 47.99em)', false, { getInitialValueInEffect: false })
}
