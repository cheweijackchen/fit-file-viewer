'use client'

import { type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react'
import { clampSheetOffset, getReleaseVelocity, getSnapOffset, resolveSheetSnap, type SheetDragSample, type SheetSnap } from '@/lib/bottomSheet'

// Pointer travel before a press turns into a drag, so taps on the header buttons still click.
const DRAG_START_PX = 6

interface Options {
  /** Distance between the half and the collapsed position (px). */
  travel: number;
  snap: SheetSnap;
  onSnapChange: (snap: SheetSnap) => void;
}

/**
 * Two-snap bottom sheet state; the drag handler belongs on the handle / header only.
 * Once pressed, the drag is tracked on `window`, so it keeps working when the pointer leaves the handle.
 */
export function useBottomSheet({ travel, snap, onSnapChange }: Options) {
  const [dragOffset, setDragOffset] = useState<number | null>(null)
  const travelRef = useRef(travel)
  const cleanupRef = useRef<(() => void) | null>(null)
  // The click that follows a drag must not reach the handle or the header buttons; cleared by the next press.
  const suppressClickRef = useRef(false)

  useEffect(() => {
    travelRef.current = travel
  })
  useEffect(() => () => cleanupRef.current?.(), [])

  function handlePointerDown(event: ReactPointerEvent<HTMLElement>) {
    if ((event.pointerType === 'mouse' && event.button !== 0) || cleanupRef.current) {
      return
    }
    suppressClickRef.current = false
    const { pointerId, clientY: startY } = event
    const from = snap
    let dragging = false
    const samples: SheetDragSample[] = [{
      time: event.timeStamp,
      y: startY 
    }]

    function handleMove(moveEvent: PointerEvent) {
      if (moveEvent.pointerId !== pointerId) {
        return
      }
      const deltaY = moveEvent.clientY - startY
      if (!dragging && Math.abs(deltaY) < DRAG_START_PX) {
        return
      }
      dragging = true
      samples.push({
        time: moveEvent.timeStamp,
        y: moveEvent.clientY 
      })
      setDragOffset(clampSheetOffset(getSnapOffset(from, travelRef.current) + deltaY, travelRef.current))
    }

    function handleUp(upEvent: PointerEvent) {
      if (upEvent.pointerId !== pointerId) {
        return
      }
      if (dragging) {
        onSnapChange(resolveSheetSnap({
          from,
          deltaY: upEvent.clientY - startY,
          velocityY: getReleaseVelocity(samples, upEvent.timeStamp),
          travel: travelRef.current,
        }))
        suppressClickRef.current = true
      }
      finish()
    }

    function handleCancel(cancelEvent: PointerEvent) {
      if (cancelEvent.pointerId === pointerId) {
        finish()
      }
    }

    function finish() {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      window.removeEventListener('pointercancel', handleCancel)
      cleanupRef.current = null
      setDragOffset(null)
    }

    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
    window.addEventListener('pointercancel', handleCancel)
    cleanupRef.current = finish
  }

  /** Capture-phase click guard for the handle / header: swallows the click that ends a drag (keyboard clicks pass). */
  function handleClickCapture(event: ReactMouseEvent<HTMLElement>) {
    if (suppressClickRef.current && event.detail > 0) {
      event.stopPropagation()
      event.preventDefault()
    }
  }

  function toggle() {
    onSnapChange(snap === 'half' ? 'collapsed' : 'half')
  }

  return {
    dragging: dragOffset !== null,
    offset: dragOffset ?? getSnapOffset(snap, travel),
    toggle,
    dragHandlers: {
      onPointerDown: handlePointerDown,
      onClickCapture: handleClickCapture,
    },
  }
}
