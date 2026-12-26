'use client'

import clsx from 'clsx'
import { type ReactNode, useState } from 'react'
import { useColumnWidth } from '@/hooks/trailRecap/useColumnWidth'
import type { ColumnMode } from '@/lib/trailRecap/columnWidth'
import { ColumnDivider } from './ColumnDivider'

interface Props {
  /** Beside each other with a divider; else `editor` lies over `wall`. */
  sideBySide: boolean;
  /** Each mode has its own width. */
  mode: ColumnMode;
  wall: ReactNode;
  editor: ReactNode;
}

/**
 * Wall and editor. The width lives here, below their parent, so dragging the divider lays both out again without
 * rendering either.
 */
export function WorkspaceColumns({ sideBySide, mode, wall, editor }: Props) {
  const { width, windowWidth, range, resize, commit, reset } = useColumnWidth(mode)
  const [dragging, setDragging] = useState(false)

  return (
    <main
      className={clsx(
        'relative min-h-0 flex-1',
        sideBySide && 'grid grid-rows-[minmax(0,1fr)] overflow-clip',
        sideBySide && !dragging && 'transition-[grid-template-columns] duration-250 ease-out motion-reduce:transition-none',
      )}
      style={sideBySide ? { gridTemplateColumns: `minmax(0, 1fr) ${width}px` } : undefined}
    >
      {wall}
      {sideBySide && (
        <ColumnDivider
          width={width}
          range={range}
          windowWidth={windowWidth}
          onDraggingChange={setDragging}
          onResize={resize}
          onCommit={commit}
          onReset={reset}
        />
      )}
      {editor}
    </main>
  )
}
