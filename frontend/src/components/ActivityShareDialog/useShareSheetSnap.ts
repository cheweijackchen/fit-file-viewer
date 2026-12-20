'use client'

import { createContext, useContext } from 'react'
import type { SheetSnap } from '@/lib/bottomSheet'

interface ShareSheetSnap {
  snap: SheetSnap;
  setSnap: (snap: SheetSnap) => void;
}

/** Sheet position, owned above the mode switch so Image ⇄ Video keeps it. */
export const ShareSheetSnapContext = createContext<ShareSheetSnap | null>(null)

export function useShareSheetSnap(): ShareSheetSnap {
  const value = useContext(ShareSheetSnapContext)
  if (!value) {
    throw new Error('useShareSheetSnap must be used inside ShareSheetSnapContext')
  }
  return value
}
