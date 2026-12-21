'use client'

import { useDebouncedValue } from '@mantine/hooks'
import { useState } from 'react'
import type { ShareColor, ShareTextColorId } from '@/lib/shareImage/types'

const TITLE_DEBOUNCE_MS = 300

/** Settings shared by the image and the video panels, so they survive switching modes. */
export function useShareSettings(initialTitle: string) {
  const [color, setColor] = useState<ShareColor>({
    kind: 'preset',
    id: 'brand' 
  })
  const [textColor, setTextColor] = useState<ShareTextColorId>('white')
  const [showTitle, setShowTitle] = useState(false)
  // Only the text is debounced; the switch applies immediately.
  const [titleText, setTitleText] = useState(initialTitle)
  const [debouncedText] = useDebouncedValue(titleText.trim(), TITLE_DEBOUNCE_MS)
  const liveTitle = showTitle && titleText.trim() ? titleText.trim() : null
  const title = showTitle && debouncedText ? debouncedText : null

  return {
    color,
    setColor,
    textColor,
    setTextColor,
    showTitle,
    setShowTitle,
    titleText,
    setTitleText,
    title,
    liveTitle,
  }
}

export type ShareSettings = ReturnType<typeof useShareSettings>
