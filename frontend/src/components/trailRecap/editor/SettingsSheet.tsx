'use client'

import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { type KeyboardEvent, type ReactNode, useRef, useState } from 'react'
import { useElementHeight } from '@/components/ActivityShareDialog/useElementHeight'
import { useSheetDrag } from '@/components/ActivityShareDialog/useSheetDrag'
import {
  clampSheetHeight, cycleSheetStage, getSheetHeights, resolveSheetStage, type SheetStage, stepSheetStage,
} from '@/lib/trailRecap/sheetStages'
import { SettingsPanel } from './SettingsPanel'
import { FOCUS_RING } from '../focusRing'

/** The smallest picture above the sheet, with its spacing. */
const MIN_PREVIEW_PX = 160

interface Props {
  title: string;
  /** Height of the area the sheet lies in. */
  containerHeight: number;
  /** Height of the playbar above the sheet; 0 without one. */
  playbarHeight: number;
  /** What the on-screen keyboard covers at the bottom. */
  keyboardInset: number;
  onDone: () => void;
  children: ReactNode;
}

/** Phones: the settings in a bottom sheet with three heights. Only its top row drags, so the content scrolls freely. */
export function SettingsSheet({ title, containerHeight, playbarHeight, keyboardInset, onDone, children }: Props) {
  const t = useTranslations('trail-recap.preview.sheet')
  const headerRef = useRef<HTMLDivElement>(null)
  const headerHeight = useElementHeight(headerRef)
  const [stage, setStage] = useState<SheetStage>('half')
  const heights = getSheetHeights({
    container: containerHeight - keyboardInset,
    header: headerHeight,
    preview: MIN_PREVIEW_PX + playbarHeight,
  })
  // With the keyboard open half of the rest would be too little to type in.
  const restHeight = heights[keyboardInset > 0 && stage !== 'low' ? 'tall' : stage]
  const { deltaY, dragHandlers } = useSheetDrag(({ deltaY: moved, velocityY }) => setStage(resolveSheetStage({
    height: clampSheetHeight(restHeight - moved, heights),
    velocityY,
    heights,
  })))
  const height = deltaY === null ? restHeight : clampSheetHeight(restHeight - deltaY, heights)

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault()
      setStage(stepSheetStage(stage, event.key === 'ArrowUp' ? 1 : -1))
    }
  }

  return (
    <SettingsPanel
      title={title}
      className={clsx(
        'mt-2 flex shrink-0 flex-col overflow-hidden rounded-t-2xl border border-b-0 border-(--mantine-color-default-border) bg-(--mantine-color-body) shadow-[0_-4px_16px_color-mix(in_srgb,var(--mantine-color-black)_20%,transparent)] starting:translate-y-full',
        deltaY === null && 'transition-[height,transform] duration-250 ease-out motion-reduce:transition-none',
      )}
      // Runs on behind the keyboard, so whatever shows above it is sheet content (see useKeyboardInset).
      style={{ height: containerHeight > 0 ? height + keyboardInset : '50%' }}
      bodyInset={keyboardInset}
      bodyHidden={stage === 'low' && deltaY === null}
      header={{
        ref: headerRef,
        className: 'touch-none select-none pb-[env(safe-area-inset-bottom)]',
        ...dragHandlers,
      }}
      handle={(
        <button
          type="button"
          aria-label={t(cycleSheetStage(stage))}
          className={clsx('flex h-5 w-full cursor-grab items-center justify-center border-0 bg-transparent p-0 active:cursor-grabbing focus-visible:outline-offset-[-3px]!', FOCUS_RING)}
          onClick={() => setStage(cycleSheetStage(stage))}
          onKeyDown={handleKeyDown}
        >
          <span
            aria-hidden
            className="h-1 w-10 rounded-full bg-(--mantine-color-gray-5)"
          />
        </button>
      )}
      onDone={onDone}
    >
      {children}
    </SettingsPanel>
  )
}
