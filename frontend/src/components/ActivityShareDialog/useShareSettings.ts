'use client'

import { useDebouncedValue } from '@mantine/hooks'
import { useState } from 'react'
import type { ShareColor, ShareTextColorId } from '@/lib/shareImage/types'
import type { VideoBackgroundKind } from '@/lib/shareVideo/types'

const TITLE_DEBOUNCE_MS = 300

export type ImageBackgroundKind = 'transparent' | 'photo'

/** Settings shared by the image and the video panels, so they survive switching modes. */
export function useShareSettings(initialTitle: string) {
  const [color, setColor] = useState<ShareColor>({
    kind: 'preset',
    id: 'brand' 
  })
  const [textColor, setTextColor] = useState<ShareTextColorId>('white')
  // Each mode has its own background choice; the photo itself is shared (see useBackgroundImage).
  const [imageBackground, setImageBackground] = useState<ImageBackgroundKind>('transparent')
  const [videoBackground, setVideoBackground] = useState<VideoBackgroundKind>('light')
  // Drawn labels are English unless the user asks for the interface language.
  const [labelsInInterfaceLanguage, setLabelsInInterfaceLanguage] = useState(false)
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
    imageBackground,
    setImageBackground,
    videoBackground,
    setVideoBackground,
    labelsInInterfaceLanguage,
    setLabelsInInterfaceLanguage,
    showTitle,
    setShowTitle,
    titleText,
    setTitleText,
    title,
    liveTitle,
  }
}

export type ShareSettings = ReturnType<typeof useShareSettings>
