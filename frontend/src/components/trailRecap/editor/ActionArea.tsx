'use client'

import { type ReactNode, useRef } from 'react'
import type { EditorView } from './layoutProps'
import { useKeepFocus } from './useKeepFocus'

interface Props {
  view: EditorView;
  className?: string;
  children: ReactNode;
}

/** Holds the buttons of the current view and keeps the keyboard focus among them when they are swapped. */
export function ActionArea({ view, className, children }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  useKeepFocus(ref, view)

  return (
    <div
      ref={ref}
      className={className}
    >
      {children}
    </div>
  )
}
