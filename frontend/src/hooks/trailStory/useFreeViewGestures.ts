'use client'

import { useEffect, useEffectEvent } from 'react'
import type { StageView } from '@/lib/shareVideo/types'
import {
  focalLengthPx,
  panView,
  rotateView,
  type ScreenPoint,
  type ViewLimits,
  zoomView,
} from '@/lib/trailStory/freeView'

/** A press that moves less than this stays a click and does not leave the video's camera. */
const DRAG_THRESHOLD_PX = 3
const BEARING_DEG_PER_PX = 0.35
const PITCH_DEG_PER_PX = 0.25
const WHEEL_ZOOM_PER_PX = 0.0015
const WHEEL_LINE_PX = 16
const KEY_PAN_PX = 60
const KEY_TURN_DEG = 5
/** Wheel events closer than this are one scroll, momentum included. */
const WHEEL_GESTURE_GAP_MS = 250
export const ZOOM_STEP = 0.8
/** Screen drag (of the ground) that each arrow key stands for. */
const KEY_DRAGS: Record<string, ScreenPoint> = {
  ArrowLeft: {
    x: KEY_PAN_PX,
    y: 0,
  },
  ArrowRight: {
    x: -KEY_PAN_PX,
    y: 0,
  },
  ArrowUp: {
    x: 0,
    y: KEY_PAN_PX,
  },
  ArrowDown: {
    x: 0,
    y: -KEY_PAN_PX,
  },
}

interface Params {
  element: HTMLElement | null;
  /** Height of the video frame on screen. */
  frameHeight: number;
  limits: ViewLimits;
  onMove: (update: (view: StageView) => StageView) => void;
  /** Dragging and the arrow keys turn and tilt instead of panning (a camera view is being adjusted). */
  orbitOnly?: boolean;
}

/**
 * Pan, zoom and rotate on the map canvas, whose center is the frame center. Whether moving is allowed right now is
 * `onMove`'s business.
 */
export function useFreeViewGestures({ element, frameHeight, limits, onMove, orbitOnly = false }: Params) {
  const move = useEffectEvent(onMove)
  const pan = useEffectEvent((view: StageView, from: ScreenPoint, to: ScreenPoint) => (
    panView(view, from, to, focalLengthPx(frameHeight), limits)
  ))
  const zoom = useEffectEvent((view: StageView, factor: number) => zoomView(view, factor, limits))
  const isOrbitOnly = useEffectEvent(() => orbitOnly)

  useEffect(() => {
    if (!element) {
      return
    }
    const pointers = new Map<number, ScreenPoint>()
    let rotating = false
    let dragging = false
    // What a gesture does is settled when it starts; if that changes under it, the rest of it does nothing.
    let pressedOrbit = false
    let wheelOrbit = false
    let lastWheelAt = -Infinity

    function toPoint(event: PointerEvent): ScreenPoint {
      const box = element!.getBoundingClientRect()
      return {
        x: event.clientX - box.left - (box.width / 2),
        y: event.clientY - box.top - (box.height / 2),
      }
    }

    function handleDown(event: PointerEvent) {
      if (pointers.size >= 2) {
        return
      }
      if (pointers.size === 0) {
        rotating = event.button === 2 || event.ctrlKey
        dragging = false
        pressedOrbit = isOrbitOnly()
      }
      pointers.set(event.pointerId, toPoint(event))
      element!.setPointerCapture?.(event.pointerId)
    }

    function handleMove(event: PointerEvent) {
      const last = pointers.get(event.pointerId)
      if (!last || isOrbitOnly() !== pressedOrbit) {
        return
      }
      const next = toPoint(event)
      if (!dragging && pointers.size === 1 && Math.hypot(next.x - last.x, next.y - last.y) < DRAG_THRESHOLD_PX) {
        return
      }
      dragging = true
      const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1]
      pointers.set(event.pointerId, next)

      if (other) {
        const before = Math.hypot(last.x - other.x, last.y - other.y)
        const after = Math.hypot(next.x - other.x, next.y - other.y)
        const turn = Math.atan2(next.y - other.y, next.x - other.x) - Math.atan2(last.y - other.y, last.x - other.x)
        // The angle wraps at ±180°; the map turns with the fingers.
        const turnDeg = Math.atan2(Math.sin(turn), Math.cos(turn)) * 180 / Math.PI
        const lift = (next.y - last.y) / 2
        move((view) => {
          const zoomed = after > 0 ? zoom(view, before / after) : view
          return rotateView(zoomed, -turnDeg, -lift * PITCH_DEG_PER_PX)
        })
      } else if (rotating || isOrbitOnly()) {
        move(view => rotateView(view, (next.x - last.x) * BEARING_DEG_PER_PX, -(next.y - last.y) * PITCH_DEG_PER_PX))
      } else {
        move(view => pan(view, last, next))
      }
    }

    function handleUp(event: PointerEvent) {
      pointers.delete(event.pointerId)
    }

    function handleWheel(event: WheelEvent) {
      // Neither scroll nor zoom the page (a trackpad pinch arrives as ctrl + wheel).
      event.preventDefault()
      if (event.timeStamp - lastWheelAt > WHEEL_GESTURE_GAP_MS) {
        wheelOrbit = isOrbitOnly()
      }
      lastWheelAt = event.timeStamp
      if (isOrbitOnly() !== wheelOrbit) {
        return
      }
      const delta = event.deltaY * (event.deltaMode === 1 ? WHEEL_LINE_PX : 1)
      if (delta) {
        move(view => zoom(view, Math.exp(delta * WHEEL_ZOOM_PER_PX)))
      }
    }

    function handleKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return
      }
      const drag = KEY_DRAGS[event.key]
      if (drag && isOrbitOnly()) {
        event.preventDefault()
        move(view => rotateView(view, -Math.sign(drag.x) * KEY_TURN_DEG, -Math.sign(drag.y) * KEY_TURN_DEG))
      } else if (drag) {
        event.preventDefault()
        move(view => pan(view, {
          x: 0,
          y: 0,
        }, drag))
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault()
        move(view => zoom(view, ZOOM_STEP))
      } else if (event.key === '-') {
        event.preventDefault()
        move(view => zoom(view, 1 / ZOOM_STEP))
      }
    }

    const preventMenu = (event: Event) => event.preventDefault()
    const listeners = {
      pointerdown: handleDown,
      pointermove: handleMove,
      pointerup: handleUp,
      pointercancel: handleUp,
      lostpointercapture: handleUp,
      wheel: handleWheel,
      keydown: handleKey,
      contextmenu: preventMenu,
    } as unknown as Record<string, EventListener>
    for (const [type, listener] of Object.entries(listeners)) {
      element.addEventListener(type, listener, { passive: false })
    }
    return () => {
      for (const [type, listener] of Object.entries(listeners)) {
        element.removeEventListener(type, listener)
      }
    }
  }, [element])
}
