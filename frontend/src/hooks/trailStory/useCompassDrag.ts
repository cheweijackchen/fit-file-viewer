import { useRef } from 'react'

/** Same feel as the compass of the MapLibre navigation control on the /map page. */
const DRAG_THRESHOLD_PX = 3
const BEARING_DEG_PER_PX = 0.8
const PITCH_DEG_PER_PX = 0.5

interface Drag {
  pointerId: number;
  x: number;
  y: number;
  moved: boolean;
}

/** Handlers for a compass button: dragging it turns and tilts the map, a plain click calls `onClick`. */
export function useCompassDrag(onTurn: (bearingDeltaDeg: number, pitchDeltaDeg: number) => void, onClick: () => void) {
  const dragRef = useRef<Drag | null>(null)
  const suppressClickRef = useRef(false)

  function handleEnd(event: React.PointerEvent) {
    const drag = dragRef.current
    if (drag?.pointerId === event.pointerId) {
      // The browser still sends a click to the button after a drag.
      suppressClickRef.current = drag.moved
      dragRef.current = null
    }
  }

  return {
    onPointerDown(event: React.PointerEvent) {
      if (dragRef.current || event.button !== 0) {
        return
      }
      suppressClickRef.current = false
      dragRef.current = {
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        moved: false,
      }
      event.currentTarget.setPointerCapture?.(event.pointerId)
    },
    onPointerMove(event: React.PointerEvent) {
      const drag = dragRef.current
      if (drag?.pointerId !== event.pointerId) {
        return
      }
      const dx = event.clientX - drag.x
      const dy = event.clientY - drag.y
      if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) {
        return
      }
      dragRef.current = {
        pointerId: drag.pointerId,
        x: event.clientX,
        y: event.clientY,
        moved: true,
      }
      onTurn(dx * BEARING_DEG_PER_PX, -dy * PITCH_DEG_PER_PX)
    },
    onPointerUp: handleEnd,
    onPointerCancel: handleEnd,
    onClick(event: React.MouseEvent) {
      const suppressed = suppressClickRef.current
      suppressClickRef.current = false
      // A keyboard click (detail 0) is never the end of a drag.
      if (!suppressed || event.detail === 0) {
        onClick()
      }
    },
  }
}
