'use client'

import clsx from 'clsx'
import type { Ref } from 'react'
import classes from './SharePreview.module.scss'

export type PreviewBackdrop = 'dark' | 'light' | 'checker'

interface Props {
  canvasRef: Ref<HTMLCanvasElement>;
  backdrop: PreviewBackdrop;
}

/** Fills its parent (the parent decides the 9:16 size). */
export function SharePreview({ canvasRef, backdrop }: Props) {
  return (
    <div className={clsx(classes.preview, classes[backdrop], 'size-full')}>
      <canvas
        ref={canvasRef}
        className="size-full"
      />
    </div>
  )
}
