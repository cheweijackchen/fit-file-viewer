'use client'

import { useDebouncedValue } from '@mantine/hooks'
import type { BackgroundPhoto } from './useBackgroundImage'

/**
 * Debounces adjustments of the photo (drag, zoom, blur). Another photo, or none, applies at once: the old bitmap is
 * closed by then and must not be drawn again.
 */
export function useSettledPhoto(photo: BackgroundPhoto | null, delayMs: number): BackgroundPhoto | null {
  const [debounced] = useDebouncedValue(photo, delayMs)
  return debounced?.image === photo?.image ? debounced : photo
}
