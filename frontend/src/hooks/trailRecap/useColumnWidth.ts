'use client'

import { useEffect, useState } from 'react'
import { clampColumnWidth, type ColumnMode, DEFAULT_COLUMN_WIDTHS, getColumnRange, parseColumnWidth } from '@/lib/trailRecap/columnWidth'

export const COLUMN_WIDTH_STORAGE_KEYS: Record<ColumnMode, string> = {
  preview: 'trail-recap-column-width',
  adjust: 'trail-recap-adjust-width',
}

function readStored(mode: ColumnMode): number | null {
  try {
    return parseColumnWidth(mode, localStorage.getItem(COLUMN_WIDTH_STORAGE_KEYS[mode]))
  } catch (error) {
    console.warn('Could not read the column width', error)
    return null
  }
}

function store(mode: ColumnMode, width: number | null) {
  try {
    if (width === null) {
      localStorage.removeItem(COLUMN_WIDTH_STORAGE_KEYS[mode])
    } else {
      localStorage.setItem(COLUMN_WIDTH_STORAGE_KEYS[mode], String(width))
    }
  } catch (error) {
    // Only this visit remembers it.
    console.warn('Could not store the column width', error)
  }
}

/** The width the user gave the column in `mode`, limited to what the window has room for. */
export function useColumnWidth(mode: ColumnMode) {
  // What the user chose; a window that is too narrow limits it only while it is.
  const [chosen, setChosen] = useState<Record<ColumnMode, number>>(() => ({
    preview: readStored('preview') ?? DEFAULT_COLUMN_WIDTHS.preview,
    adjust: readStored('adjust') ?? DEFAULT_COLUMN_WIDTHS.adjust,
  }))
  const [windowWidth, setWindowWidth] = useState(() => window.innerWidth)

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  function choose(next: number) {
    setChosen(current => ({
      ...current,
      [mode]: next,
    }))
  }

  return {
    width: clampColumnWidth(mode, chosen[mode], windowWidth),
    windowWidth,
    range: getColumnRange(mode, windowWidth),
    /** Follows a drag; `commit` keeps the result. */
    resize: (next: number) => choose(clampColumnWidth(mode, next, windowWidth)),
    commit(next: number) {
      const clamped = clampColumnWidth(mode, next, windowWidth)
      choose(clamped)
      store(mode, clamped)
    },
    reset() {
      choose(DEFAULT_COLUMN_WIDTHS[mode])
      store(mode, null)
    },
  }
}
