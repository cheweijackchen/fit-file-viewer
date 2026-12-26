'use client'

import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { type KeyboardEvent, type PointerEvent, useRef, useState } from 'react'
import type { WidthRange } from '@/lib/trailRecap/columnWidth'
import { FOCUS_RING } from './focusRing'

const KEY_STEP_PX = 24

interface Props {
  /** Width of the column to the right of the divider. */
  width: number;
  range: WidthRange;
  windowWidth: number;
  onDraggingChange: (dragging: boolean) => void;
  onResize: (width: number) => void;
  onCommit: (width: number) => void;
  onReset: () => void;
}

/** The line between wall and preview: drag, arrow keys, or double-click for the default. */
export function ColumnDivider({ width, range, windowWidth, onDraggingChange, onResize, onCommit, onReset }: Props) {
  const t = useTranslations('trail-recap.columns')
  const dragRef = useRef<{ startX: number; startWidth: number; moved: boolean; } | null>(null)
  const [dragging, setDragging] = useState(false)
  // The value is the position of the line, so the arrow keys move it the way they point.
  const toPercent = (columnWidth: number) => Math.round(((windowWidth - columnWidth) / windowWidth) * 100)

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) {
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      startX: event.clientX,
      startWidth: width,
      moved: false,
    }
    setDragging(true)
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    if (drag && event.clientX !== drag.startX) {
      if (!drag.moved) {
        onDraggingChange(true)
      }
      drag.moved = true
    }
    if (drag?.moved) {
      onResize(drag.startWidth + drag.startX - event.clientX)
    }
  }

  function handlePointerEnd() {
    if (dragRef.current?.moved) {
      onCommit(width)
    }
    dragRef.current = null
    setDragging(false)
    onDraggingChange(false)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const targets: Record<string, number> = {
      ArrowLeft: width + KEY_STEP_PX,
      ArrowRight: width - KEY_STEP_PX,
      Home: range.max,
      End: range.min,
    }
    if (event.key in targets) {
      event.preventDefault()
      onCommit(targets[event.key])
    }
  }

  return (
    <div
      role="separator"
      tabIndex={0}
      title={t('hint')}
      aria-label={t('resize')}
      aria-orientation="vertical"
      aria-valuemin={toPercent(range.max)}
      aria-valuemax={toPercent(range.min)}
      aria-valuenow={toPercent(width)}
      className={clsx('group relative z-10 col-start-2 row-start-1 flex w-4 -translate-x-1/2 cursor-col-resize touch-none items-center justify-center rounded-sm select-none focus-visible:outline-offset-[-3px]!', FOCUS_RING)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onKeyDown={handleKeyDown}
      onDoubleClick={onReset}
    >
      <span
        aria-hidden
        className={clsx('h-12 w-1.5 rounded-full transition-colors group-hover:bg-(--mantine-color-yellow-5)', dragging ? 'bg-(--mantine-color-yellow-5)' : 'bg-(--mantine-color-gray-5)')}
      />
    </div>
  )
}
