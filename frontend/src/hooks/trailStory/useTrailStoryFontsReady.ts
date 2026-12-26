'use client'

import { useEffect, useState } from 'react'
import { loadShareFonts } from '@/lib/shareImage/resolveStyle'
import type { ShareFonts } from '@/lib/shareImage/types'

/**
 * Loads the canvas fonts for `sampleText`. `key` names the last loaded set (null until the first load); `pending` is
 * true while the wanted set is still loading. A failed load counts as loaded, so it can never stay pending.
 */
export function useTrailStoryFontsReady(fonts: ShareFonts | null, sampleText: string): { key: string | null; pending: boolean; } {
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
          setLoadedKey(toKey(text, numeric, sampleText))
        }
      })
    return () => {
      cancelled = true
    }
  }, [text, numeric, sampleText])

  return {
    key: loadedKey,
    pending: text !== undefined && numeric !== undefined && loadedKey !== toKey(text, numeric, sampleText),
  }
}

function toKey(text: string, numeric: string, sampleText: string): string {
  return `${text}|${numeric}|${sampleText}`
}
