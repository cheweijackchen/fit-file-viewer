import { type PointerEvent as ReactPointerEvent, useRef, useState } from 'react'
import { resolveSwipe, SWIPE_START_PX } from '@/lib/trailRecap/swipe'

interface Options {
  enabled: boolean;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
}

interface Press {
  pointerId: number;
  startX: number;
  startY: number;
  startTime: number;
  swiping: boolean;
}

/** Horizontal swipe with one finger (or the mouse): `offset` follows it, the release decides. */
export function useSwipe({ enabled, hasPrevious, hasNext, onPrevious, onNext }: Options) {
  const [offset, setOffset] = useState<number | null>(null)
  const pressRef = useRef<Press | null>(null)

  function handlePointerDown(event: ReactPointerEvent<HTMLElement>) {
    // A second finger is a pinch, not a swipe.
    if (!enabled || !event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) {
      cancel()
      return
    }
    pressRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startTime: event.timeStamp,
      swiping: false,
    }
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLElement>) {
    const press = pressRef.current
    if (!press || press.pointerId !== event.pointerId) {
      return
    }
    const deltaX = event.clientX - press.startX
    if (!press.swiping) {
      if (Math.abs(deltaX) < SWIPE_START_PX || Math.abs(deltaX) <= Math.abs(event.clientY - press.startY)) {
        return
      }
      press.swiping = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    setOffset(deltaX)
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLElement>) {
    const press = pressRef.current
    if (!press || press.pointerId !== event.pointerId) {
      return
    }
    if (press.swiping) {
      const direction = resolveSwipe({
        deltaX: event.clientX - press.startX,
        durationMs: event.timeStamp - press.startTime,
        width: event.currentTarget.clientWidth,
        hasPrevious,
        hasNext,
      })
      if (direction === 'previous') {
        onPrevious()
      } else if (direction === 'next') {
        onNext()
      }
    }
    cancel()
  }

  function cancel() {
    pressRef.current = null
    setOffset(null)
  }

  return {
    /** Null while not swiping. */
    offset,
    handlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: cancel,
    },
  }
}
