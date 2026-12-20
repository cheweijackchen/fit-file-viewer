import { type PointerEvent as ReactPointerEvent, useEffect, useLayoutEffect, useRef } from 'react'
import type { PreviewPoint, PreviewSize } from '@/lib/shareVideo/types'

/** Exponent factor per px of wheel delta; trackpad pinch (ctrlKey) reports small deltas, so it needs a larger factor. */
const WHEEL_ZOOM_SPEED = 0.002
const PINCH_WHEEL_ZOOM_SPEED = 0.01
const WHEEL_LINE_HEIGHT_PX = 16
/** Caps one wheel event so a single tick cannot zoom abruptly (Ctrl + a mouse wheel notch reports 100). */
const WHEEL_MAX_DELTA_PX = 50
/** Tighter cap for the ctrlKey path (trackpad pinch, Ctrl + wheel), which uses a larger zoom speed. */
const PINCH_WHEEL_MAX_DELTA_PX = 20

interface TrackedPointer extends PreviewPoint {
  pointerType: string;
}

/** Minimal shape of WebKit's non-standard GestureEvent (macOS Safari trackpad pinch). */
interface GestureLikeEvent extends Event {
  scale: number;
  clientX: number;
  clientY: number;
}

interface Options {
  onPan?: (deltaX: number, deltaY: number, previewSize: PreviewSize) => void;
  onZoom?: (scale: number, anchor: PreviewPoint, previewSize: PreviewSize) => void;
}

function centroidOf(points: PreviewPoint[]): PreviewPoint {
  return {
    x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
    y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
  }
}

function wheelDeltaToPx(event: WheelEvent): number {
  const max = event.ctrlKey ? PINCH_WHEEL_MAX_DELTA_PX : WHEEL_MAX_DELTA_PX
  // A page-mode event is always a big jump: treat it as the cap, keeping the sign.
  const delta = event.deltaMode === WheelEvent.DOM_DELTA_PAGE
    ? Math.sign(event.deltaY) * max
    : event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? WHEEL_LINE_HEIGHT_PX : 1)
  return Math.max(-max, Math.min(max, delta))
}

/**
 * Pointer / wheel / WebKit-gesture handling for the background photo: one pointer pans,
 * two pointers pan + pinch-zoom, the wheel and trackpad pinch zoom around the cursor.
 */
export function useBackgroundGestures({ onPan, onZoom }: Options) {
  const containerRef = useRef<HTMLDivElement>(null)
  const pointersRef = useRef(new Map<number, TrackedPointer>())
  // Baseline of the previous gesture step: centroid (client px) and finger distance (two pointers only).
  const lastCentroidRef = useRef<PreviewPoint | null>(null)
  const lastDistanceRef = useRef<number | null>(null)
  const onZoomRef = useRef(onZoom)
  const gestureActiveRef = useRef(false)
  const gestureScaleRef = useRef(1)

  useLayoutEffect(() => {
    onZoomRef.current = onZoom
  }, [onZoom])

  useEffect(() => {
    const element = containerRef.current
    if (!element) {
      return
    }
    const target: HTMLDivElement = element

    function handleWheel(event: WheelEvent) {
      const zoom = onZoomRef.current
      // Mostly-horizontal scrolls (trackpad swipe, Shift + wheel) belong to the surrounding carousel.
      if (!zoom || !(event.ctrlKey || Math.abs(event.deltaY) >= Math.abs(event.deltaX))) {
        return
      }
      // Registered non-passive so the page does not scroll / browser-zoom while zooming the photo.
      event.preventDefault()
      // Safari already reports the pinch through gesture events; don't zoom twice.
      if (event.ctrlKey && gestureActiveRef.current) {
        return
      }
      const rect = target.getBoundingClientRect()
      const speed = event.ctrlKey ? PINCH_WHEEL_ZOOM_SPEED : WHEEL_ZOOM_SPEED
      zoom(Math.exp(-wheelDeltaToPx(event) * speed), {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      }, {
        width: rect.width,
        height: rect.height,
      })
    }

    function hasTouchPointer() {
      return [...pointersRef.current.values()].some(pointer => pointer.pointerType === 'touch')
    }

    function handleGestureStart(event: Event) {
      if (!onZoomRef.current) {
        return
      }
      event.preventDefault()
      gestureActiveRef.current = true
      gestureScaleRef.current = 1
    }

    function handleGestureChange(event: Event) {
      const zoom = onZoomRef.current
      if (!zoom) {
        return
      }
      event.preventDefault()
      const gesture = event as GestureLikeEvent
      const last = gestureScaleRef.current
      gestureScaleRef.current = gesture.scale
      // onZoom became available mid-pinch: only record the baseline so the photo does not jump.
      if (!gestureActiveRef.current) {
        return
      }
      // iOS sends pointer events for the same two fingers; the pointer path already zooms.
      if (hasTouchPointer() || !(last > 0) || !(gesture.scale > 0)) {
        return
      }
      const rect = target.getBoundingClientRect()
      zoom(gesture.scale / last, {
        x: gesture.clientX - rect.left,
        y: gesture.clientY - rect.top,
      }, {
        width: rect.width,
        height: rect.height,
      })
    }

    function handleGestureEnd(event: Event) {
      if (onZoomRef.current) {
        event.preventDefault()
      }
      gestureActiveRef.current = false
      gestureScaleRef.current = 1
    }

    target.addEventListener('wheel', handleWheel, { passive: false })
    target.addEventListener('gesturestart', handleGestureStart, { passive: false })
    target.addEventListener('gesturechange', handleGestureChange, { passive: false })
    target.addEventListener('gestureend', handleGestureEnd, { passive: false })
    return () => {
      target.removeEventListener('wheel', handleWheel)
      target.removeEventListener('gesturestart', handleGestureStart)
      target.removeEventListener('gesturechange', handleGestureChange)
      target.removeEventListener('gestureend', handleGestureEnd)
    }
  }, [])

  function resetBaseline() {
    const points = [...pointersRef.current.values()]
    if (points.length === 0) {
      lastCentroidRef.current = null
      lastDistanceRef.current = null
      return
    }
    lastCentroidRef.current = centroidOf(points)
    lastDistanceRef.current = points.length === 2
      ? Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y)
      : null
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!onPan && !onZoom) {
      return
    }
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return
    }
    // Ignore a third finger and beyond.
    if (pointersRef.current.size >= 2) {
      return
    }
    // Stop the browser from starting a text selection while the photo is dragged.
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    pointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      pointerType: event.pointerType,
    })
    resetBaseline()
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const pointers = pointersRef.current
    if (!pointers.has(event.pointerId)) {
      return
    }
    pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      pointerType: event.pointerType,
    })
    const lastCentroid = lastCentroidRef.current
    if (!lastCentroid) {
      return
    }
    const points = [...pointers.values()]
    const centroid = centroidOf(points)
    const rect = event.currentTarget.getBoundingClientRect()
    const previewSize = {
      width: rect.width,
      height: rect.height,
    }
    // Pan first, then zoom around the new centroid: the pinch anchor then stays exactly under the fingers.
    onPan?.(centroid.x - lastCentroid.x, centroid.y - lastCentroid.y, previewSize)
    lastCentroidRef.current = centroid
    if (points.length === 2 && onZoom) {
      const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y)
      const lastDistance = lastDistanceRef.current
      if (lastDistance && lastDistance > 0 && distance > 0) {
        onZoom(distance / lastDistance, {
          x: centroid.x - rect.left,
          y: centroid.y - rect.top,
        }, previewSize)
      }
      lastDistanceRef.current = distance
    }
  }

  /** Idempotent: pointerup / pointercancel and the lostpointercapture that follows may all call it. */
  function handlePointerEnd(event: ReactPointerEvent<HTMLDivElement>) {
    if (pointersRef.current.delete(event.pointerId)) {
      resetBaseline()
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  return {
    containerRef,
    handlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerEnd,
      onPointerCancel: handlePointerEnd,
      onLostPointerCapture: handlePointerEnd,
    },
  }
}
