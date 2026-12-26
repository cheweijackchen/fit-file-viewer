'use client'

import { type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react'
import { getReleaseVelocity, type SheetDragSample } from '@/lib/bottomSheet'

// Pointer travel before a press turns into a drag, so taps on the header buttons still click.
const DRAG_START_PX = 6

export interface SheetRelease {
  /** Pointer displacement since the drag started (px, positive = downward). */
  deltaY: number;
  /** Release velocity (px/ms, positive = downward). */
  velocityY: number;
}

/**
 * Vertical drag of a bottom sheet; the handlers belong on the handle / header only.
 * Once pressed, the drag is tracked on `window`, so it keeps working when the pointer leaves the handle.
 */
export function useSheetDrag(onRelease: (release: SheetRelease) => void) {
  const [deltaY, setDeltaY] = useState<number | null>(null)
  const onReleaseRef = useRef(onRelease)
  const cleanupRef = useRef<(() => void) | null>(null)
  // The click that follows a drag must not reach the handle or the header buttons; cleared by the next press.
  const suppressClickRef = useRef(false)

  useEffect(() => {
    onReleaseRef.current = onRelease
  })
  useEffect(() => () => cleanupRef.current?.(), [])

  function handlePointerDown(event: ReactPointerEvent<HTMLElement>) {
    if ((event.pointerType === 'mouse' && event.button !== 0) || cleanupRef.current) {
      return
    }
    suppressClickRef.current = false
    const { pointerId, clientY: startY } = event
    let dragging = false
    const samples: SheetDragSample[] = [{
      time: event.timeStamp,
      y: startY,
    }]

    function handleMove(moveEvent: PointerEvent) {
      if (moveEvent.pointerId !== pointerId) {
        return
      }
      const nextDeltaY = moveEvent.clientY - startY
      if (!dragging && Math.abs(nextDeltaY) < DRAG_START_PX) {
        return
      }
      dragging = true
      samples.push({
        time: moveEvent.timeStamp,
        y: moveEvent.clientY,
      })
      setDeltaY(nextDeltaY)
    }

    function handleUp(upEvent: PointerEvent) {
      if (upEvent.pointerId !== pointerId) {
        return
      }
      if (dragging) {
        onReleaseRef.current({
          deltaY: upEvent.clientY - startY,
          velocityY: getReleaseVelocity(samples, upEvent.timeStamp),
        })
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
      setDeltaY(null)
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

  return {
    /** Null while not dragging. */
    deltaY,
    dragHandlers: {
      onPointerDown: handlePointerDown,
      onClickCapture: handleClickCapture,
    },
  }
}
