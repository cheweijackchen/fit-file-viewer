'use client'

import { useEffect, useState } from 'react'
import { loadShareFonts } from '@/lib/shareImage/resolveStyle'
import type { ShareFonts } from '@/lib/shareImage/types'

/** Loads the canvas fonts for `sampleText`; returns the key of the last loaded set (null until the first load). */
export function useTrailStoryFontsReady(fonts: ShareFonts | null, sampleText: string): string | null {
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const text = fonts?.text
  const numeric = fonts?.numeric

  useEffect(() => {
    if (text === undefined || numeric === undefined) {
      return
    }
    let cancelled = false
    loadShareFonts({
      text,
      numeric,
    }, sampleText)
      .catch((error: unknown) => {
        // Drawing with a fallback family beats never drawing.
        console.error(error)
      })
      .then(() => {
        if (!cancelled) {
          setLoadedKey(`${text}|${numeric}|${sampleText}`)
        }
      })
    return () => {
      cancelled = true
    }
  }, [text, numeric, sampleText])

  return loadedKey
}
