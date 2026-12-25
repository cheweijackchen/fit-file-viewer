'use client'

import { useEffect, useRef, useState } from 'react'
import type { CameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import { findViewSlot, type ViewSlot } from '@/lib/trailStory/cameraTimeline'
import { centeredInside, followScroll } from '@/lib/trailStory/timelineScale'

interface Params {
  editor: CameraViewEditor;
  contentWidth: number;
  /** Space before and after the content inside the scroller. */
  padding: number;
  isPlaying: boolean;
  isHeld: () => boolean;
  subscribeTime: (listener: (tMs: number) => void) => () => void;
}

/** Moves the playhead with the video, keeps it in sight and keeps the add button over it. */
export function useTimelinePlayhead({ editor, contentWidth, padding, isPlaying, isHeld, subscribeTime }: Params) {
  const { totalMs, placed, region } = editor
  const scrollerRef = useRef<HTMLDivElement | null>(null)
  const playheadRef = useRef<HTMLDivElement>(null)
  const addRef = useRef<HTMLDivElement>(null)
  const timeRef = useRef<number | null>(null)
  const [slotKind, setSlotKind] = useState<ViewSlot['kind']>('here')
  const xAt = (ms: number) => (ms / totalMs) * contentWidth

  function placeAddButton() {
    const scroller = scrollerRef.current
    const button = addRef.current
    if (scroller && button && timeRef.current !== null) {
      const x = padding + xAt(timeRef.current) - scroller.scrollLeft
      button.style.transform = `translateX(${centeredInside(x, button.offsetWidth, scroller.clientWidth)}px)`
    }
  }

  useEffect(() => subscribeTime((tMs) => {
    // The first time after unfolding counts as moved, so the playhead starts in sight.
    const moved = timeRef.current === null || Math.abs(timeRef.current - tMs) > 1
    // Not before the width is known, or that first time would be spent scrolling nothing.
    timeRef.current = contentWidth > 0 ? tMs : null
    if (playheadRef.current) {
      playheadRef.current.style.left = `${xAt(tMs)}px`
    }
    const scroller = scrollerRef.current
    if (scroller && moved && !isHeld()) {
      const left = followScroll(padding + xAt(tMs), scroller.scrollLeft, scroller.clientWidth, isPlaying)
      if (left !== null) {
        scroller.scrollLeft = left
      }
    }
    setSlotKind(findViewSlot(placed, region, tMs).kind)
    placeAddButton()
  }))

  // The button's width changes with its text.
  useEffect(() => {
    placeAddButton()
  })

  return {
    scrollerRef,
    playheadRef,
    addRef,
    slotKind,
    placeAddButton,
  }
}
