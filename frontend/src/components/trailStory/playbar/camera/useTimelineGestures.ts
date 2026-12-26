'use client'

import { useRef, useState } from 'react'
import type { CameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import type { PlacedCameraView, TimeRange } from '@/lib/shareVideo/flyover/cameraViews'
import { dragView, VIEW_STEP_MS, viewBounds, type ViewDragMode } from '@/lib/trailStory/cameraTimeline'

const DRAG_THRESHOLD_PX = 3
/** With Shift the arrow keys take bigger steps. */
const BIG_STEP_MS = 1000
const KEY_DIRECTIONS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowDown: -1,
  ArrowRight: 1,
  ArrowUp: 1,
}

interface Drag {
  id: string;
  mode: ViewDragMode;
  pointerId: number;
  x: number;
  /** As it was when pressed: every move is worked out from these, so nothing adds up along the way. */
  origin: PlacedCameraView;
  bounds: TimeRange;
  views: ReturnType<CameraViewEditor['stored']>;
  moved: boolean;
}

/** A run of arrow key repeats, worked out from what was there at the first press like a drag. */
interface KeyRun {
  id: string;
  mode: ViewDragMode;
  range: TimeRange;
  bounds: TimeRange;
  views: ReturnType<CameraViewEditor['stored']>;
}

interface Params {
  editor: CameraViewEditor;
  /** The element as wide as the whole video. */
  contentRef: React.RefObject<HTMLDivElement | null>;
  contentWidth: number;
  onSeek: (tMs: number) => void;
}

/** Scrubbing the ruler and the track, and dragging or keying the views on it. */
export function useTimelineGestures({ editor, contentRef, contentWidth, onSeek }: Params) {
  const { totalMs, placed, region, selected } = editor
  const scrubbing = useRef(false)
  const dragRef = useRef<Drag | null>(null)
  const draggedRef = useRef(false)
  const keyRun = useRef<KeyRun | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)

  const timeAt = (clientX: number) => {
    const box = contentRef.current!.getBoundingClientRect()
    const ms = ((clientX - box.left) / box.width) * totalMs
    return Math.round(Math.min(totalMs, Math.max(0, ms)) / VIEW_STEP_MS) * VIEW_STEP_MS
  }

  /** The ruler scrubs with anything; the track only with a mouse, a finger there scrolls and taps. */
  function scrubHandlers(withTouch: boolean) {
    const end = () => {
      scrubbing.current = false
    }
    return {
      onPointerDown(event: React.PointerEvent) {
        // A finger's drag on a block ends without a click, which would leave this set.
        draggedRef.current = false
        if (event.button !== 0 || (!withTouch && event.pointerType === 'touch')) {
          return
        }
        scrubbing.current = true
        draggedRef.current = true
        event.currentTarget.setPointerCapture(event.pointerId)
        onSeek(timeAt(event.clientX))
      },
      onPointerMove(event: React.PointerEvent) {
        if (scrubbing.current) {
          onSeek(timeAt(event.clientX))
        }
      },
      onPointerUp: end,
      onPointerCancel: end,
    }
  }

  function handleTrackClick(event: React.MouseEvent) {
    // A mouse press has already moved the playhead; this is the tap of a finger.
    if (!draggedRef.current) {
      onSeek(timeAt(event.clientX))
    }
    draggedRef.current = false
  }

  function startDrag(event: React.PointerEvent, mode: ViewDragMode, view: PlacedCameraView) {
    event.stopPropagation()
    draggedRef.current = false
    // An unselected block scrolls under a finger.
    if (event.button !== 0 || (event.pointerType === 'touch' && selected?.id !== view.id)) {
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      id: view.id,
      mode,
      pointerId: event.pointerId,
      x: event.clientX,
      origin: view,
      bounds: viewBounds(placed, view.id, region),
      views: editor.stored(),
      moved: false,
    }
  }

  const dragHandlers = {
    onPointerMove(event: React.PointerEvent) {
      const drag = dragRef.current
      if (drag?.pointerId !== event.pointerId) {
        return
      }
      const dx = event.clientX - drag.x
      if (!drag.moved) {
        if (Math.abs(dx) < DRAG_THRESHOLD_PX) {
          return
        }
        drag.moved = true
        draggedRef.current = true
        setDragging(drag.id)
        editor.select(drag.id)
      }
      const range = dragView(drag.origin, drag.mode, (dx / contentWidth) * totalMs, drag.bounds)
      editor.retime(drag.id, range, drag.views, drag.mode)
    },
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
  }

  function endDrag(event: React.PointerEvent) {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null
      setDragging(null)
      editor.apply()
    }
  }

  function selectByClick(id: string) {
    // The click that ends a drag changes nothing.
    if (!draggedRef.current) {
      editor.select(id)
    }
    draggedRef.current = false
  }

  /** The arrow keys move the view or one of its ends. */
  function handleViewKey(event: React.KeyboardEvent, mode: ViewDragMode, view: PlacedCameraView) {
    const direction = KEY_DIRECTIONS[event.key]
    if (direction) {
      event.preventDefault()
      if (selected?.id !== view.id) {
        editor.select(view.id)
      }
      const step = direction * (event.shiftKey ? BIG_STEP_MS : VIEW_STEP_MS)
      let run = keyRun.current
      if (!event.repeat || run?.id !== view.id || run.mode !== mode) {
        run = {
          id: view.id,
          mode,
          range: view,
          bounds: viewBounds(placed, view.id, region),
          views: editor.stored(),
        }
      }
      run = {
        ...run,
        range: dragView(run.range, mode, step, run.bounds),
      }
      keyRun.current = run
      editor.retime(view.id, run.range, run.views, mode)
      editor.applySoon()
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault()
      editor.remove(view.id, true)
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      editor.select(view.id)
    }
  }

  return {
    /** The view being dragged, if any. */
    dragging,
    /** True while the pointer moves the playhead or a view: the timeline must not scroll under it. */
    isHeld: () => scrubbing.current || !!dragRef.current,
    scrubHandlers,
    handleTrackClick,
    startDrag,
    dragHandlers,
    selectByClick,
    handleViewKey,
  }
}
