'use client'

import { useEffect, useState } from 'react'
import { loadShareFonts } from '@/lib/shareImage/resolveStyle'
import type { ShareFonts } from '@/lib/shareImage/types'

/** Loads the canvas fonts for `sampleText`; returns the key of the last loaded set (null until the first load). */
export function useShareFontsReady(fonts: ShareFonts, sampleText: string): string | null {
  const [loadedKey, setLoadedKey] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    loadShareFonts(fonts, sampleText)
      .then(() => {
        if (!cancelled) {
          setLoadedKey(`${fonts.text}|${fonts.numeric}|${sampleText}`)
        }
      })
      .catch((error: unknown) => {
        console.error(error)
      })
    return () => {
      cancelled = true
    }
  }, [fonts, sampleText])

  return loadedKey
}
