'use client'

import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { type FocusEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { useKeyboardInset } from '@/hooks/useKeyboardInset'
import { useBottomSheet } from '../useBottomSheet'
import { useElementHeight } from '../useElementHeight'
import { useShareSheetSnap } from '../useShareSheetSnap'

// Preview height kept above the sheet while the keyboard is open.
const MIN_PREVIEW_PX = 96
// Space kept below the focused field, above the keyboard.
const FIELD_MARGIN_PX = 16

interface Props {
  /** Fills the space above the sheet and re-fits when the sheet moves. */
  preview: ReactNode;
  /** Left of the header row (e.g. the template name). */
  headerLabel?: ReactNode;
  /** Right of the header row (e.g. the Image / Video toggle). */
  headerAction?: ReactNode;
  controls: ReactNode;
  /** Pinned to the sheet bottom in every state. */
  actions: ReactNode;
}

/**
 * Full-height preview with a half-height bottom sheet (two snaps) over it. Only the handle / header
 * drag the sheet; the content area scrolls on its own so it never competes with the preview gestures.
 */
export function ShareBottomSheet({ preview, headerLabel, headerAction, controls, actions }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  const controlsId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const controlsRef = useRef<HTMLDivElement>(null)
  const containerHeight = useElementHeight(rootRef)
  const topHeight = useElementHeight(topRef)
  const actionsHeight = useElementHeight(actionsRef)
  const keyboardInset = useKeyboardInset(rootRef)
  const { snap, setSnap } = useShareSheetSnap()
  // Bottom of the text field being typed in, from the top of the controls; null for fields outside them (popovers).
  const [fieldBottom, setFieldBottom] = useState<number | null>(null)

  // The keyboard covers the actions; the rest of the sheet keeps at least this much height above it.
  const collapsedHeight = topHeight + actionsHeight
  const inset = Math.min(keyboardInset, Math.max(containerHeight - collapsedHeight, 0))
  const maxSheetHeight = Math.round(Math.min(
    containerHeight / 2,
    Math.max(containerHeight - inset - MIN_PREVIEW_PX, collapsedHeight),
  ))
  // While typing, only the sheet down to the field stays above the keyboard, so the preview gets the rest.
  const sheetHeight = inset > 0 && fieldBottom !== null
    ? Math.min(topHeight + fieldBottom + FIELD_MARGIN_PX, maxSheetHeight)
    : maxSheetHeight
  const travel = Math.max(sheetHeight - collapsedHeight, 0)
  const { dragging, offset, toggle, dragHandlers } = useBottomSheet({
    travel,
    snap,
    onSnapChange: setSnap 
  })
  const expanded = snap === 'half'
  const previewBottom = (expanded ? sheetHeight : collapsedHeight) + inset

  // No transition for the first measurement, so the preview doesn't visibly shrink on open.
  const measured = containerHeight > 0 && topHeight > 0
  const [animated, setAnimated] = useState(false)
  useEffect(() => {
    if (!measured) {
      return
    }
    const frame = requestAnimationFrame(() => setAnimated(true))
    return () => cancelAnimationFrame(frame)
  }, [measured])

  // Not cleared on blur: the keyboard is still closing then, and the sheet would jump to another height first.
  function handleControlsFocus(event: FocusEvent<HTMLDivElement>) {
    const target = event.target
    if (!target.matches('textarea, input:not([type]), input[type="text"]')) {
      return
    }
    // React focus events also bubble out of portals, so check the DOM.
    const area = controlsRef.current
    setFieldBottom(area?.contains(target)
      ? Math.round(target.getBoundingClientRect().bottom - area.getBoundingClientRect().top + area.scrollTop)
      : null)
  }

  return (
    <div
      ref={rootRef}
      className="relative min-h-0 flex-1 overflow-hidden"
    >
      <div
        className={clsx('absolute inset-x-0 top-0', animated && 'transition-[bottom] duration-200 ease-out motion-reduce:transition-none')}
        style={{ bottom: previewBottom }}
      >
        {preview}
      </div>
      <div
        className="pointer-events-none absolute inset-x-0"
        // Runs on behind the keyboard, so whatever shows above it is sheet content (see useKeyboardInset).
        style={{
          bottom: 0,
          height: sheetHeight + inset,
        }}
      >
        <div
          className={clsx(
            'pointer-events-auto absolute inset-x-0 top-0 flex flex-col rounded-t-(--mantine-radius-lg) border border-b-0 border-(--mantine-color-default-border) bg-(--mantine-color-body) shadow-[0_-4px_16px_color-mix(in_srgb,var(--mantine-color-black)_30%,transparent)]',
            animated && !dragging && 'transition-transform duration-200 ease-out motion-reduce:transition-none',
          )}
          style={{
            bottom: actionsHeight,
            transform: `translateY(${offset}px)` 
          }}
        >
          <div
            ref={topRef}
            className="shrink-0 touch-none select-none"
            {...dragHandlers}
          >
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={controlsId}
              aria-label={expanded ? t('sheet.collapse') : t('sheet.expand')}
              className="flex h-3.5 w-full cursor-grab items-end justify-center border-0 bg-transparent p-0 active:cursor-grabbing"
              onClick={toggle}
            >
              <span className="h-1 w-10 rounded-full bg-(--mantine-color-gray-5)" />
            </button>
            <div className="flex min-h-11 items-center justify-between gap-3 px-4 pb-2">
              <div className="min-w-0 truncate text-sm font-medium">{headerLabel}</div>
              {headerAction}
            </div>
          </div>
          <div
            ref={controlsRef}
            id={controlsId}
            className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] content-start gap-5 overflow-y-auto overscroll-contain px-4 pt-1 pb-4"
            // Lets the last controls scroll clear of the keyboard.
            style={inset > 0 ? { paddingBottom: inset } : undefined}
            inert={!expanded}
            onFocus={handleControlsFocus}
          >
            {controls}
          </div>
        </div>
        <div
          ref={actionsRef}
          inert={inset > 0}
          className="pointer-events-auto absolute inset-x-0 bottom-0 bg-(--mantine-color-body) pb-[env(safe-area-inset-bottom)]"
        >
          {actions}
        </div>
      </div>
    </div>
  )
}
