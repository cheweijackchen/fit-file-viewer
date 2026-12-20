'use client'

import type { ReactNode } from 'react'
import { useIsShareMobile } from '../useIsShareMobile'
import { ShareBottomSheet } from './ShareBottomSheet'

interface Props {
  /** The template carousel. */
  preview: ReactNode;
  /** Option rows below the preview (desktop) / inside the sheet (phone). */
  controls: ReactNode;
  /** Export buttons, pinned to the bottom. */
  actions: ReactNode;
  /** Phone sheet header, left: the current template name. */
  headerLabel?: ReactNode;
  /** Phone sheet header, right: the Image / Video toggle (on desktop the carousel hosts it). */
  headerAction?: ReactNode;
}

/** Desktop: preview + controls scroll together above the action bar. Phone: full-screen preview with a bottom sheet. */
export function ShareEditorLayout({ preview, controls, actions, headerLabel, headerAction }: Props) {
  const isMobile = useIsShareMobile()

  if (!isMobile) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] content-start gap-5 overflow-y-auto px-4 pb-4">
          {preview}
          {controls}
        </div>
        {actions}
      </div>
    )
  }

  return (
    <ShareBottomSheet
      preview={preview}
      headerLabel={headerLabel}
      headerAction={headerAction}
      controls={controls}
      actions={actions}
    />
  )
}
