import clsx from 'clsx'
import type { ReactNode } from 'react'

interface Props {
  /** While true nothing inside can be clicked, dragged, focused or typed into. */
  locked: boolean;
  /** Fades the region while locked (leave off for the preview, which stays readable). */
  dim?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * One switch for "do not touch": `inert` removes the whole subtree from pointer, touch, keyboard and
 * assistive-tech interaction, so no individual control needs its own disabled logic (Mantine sliders,
 * swatches, the carousel's scroll and click handling are all covered).
 */
export function ShareLockedRegion({ locked, dim = false, className, children }: Props) {
  return (
    <div
      inert={locked}
      aria-busy={locked || undefined}
      className={clsx(className, 'transition-opacity', locked && dim && 'opacity-50')}
    >
      {children}
    </div>
  )
}
