'use client'

import clsx from 'clsx'
import type { ReactNode } from 'react'
import { getWallTemplateSize, type TrailRecapTemplateId } from '@/lib/trailRecap/templates'
import { PreviewBox } from './PreviewBox'
import { useSwipe } from './useSwipe'

/** How much of a swipe shows at the first and last template. */
const END_RESISTANCE = 0.25

interface Props {
  templateId: TrailRecapTemplateId;
  previous?: TrailRecapTemplateId;
  next?: TrailRecapTemplateId;
  /** Swiping is off, e.g. while the photo can be dragged. */
  locked: boolean;
  onChange: (templateId: TrailRecapTemplateId) => void;
  /** The shown template at full size. */
  live: ReactNode;
  /** A stand-in for the templates beside it. */
  renderNeighbour: (templateId: TrailRecapTemplateId) => ReactNode;
}

/** The shown template with its neighbours just outside the screen; swiping changes it. */
export function TemplatePager({ templateId, previous, next, locked, onChange, live, renderNeighbour }: Props) {
  const { offset, handlers } = useSwipe({
    enabled: !locked,
    hasPrevious: !!previous,
    hasNext: !!next,
    onPrevious: () => previous && onChange(previous),
    onNext: () => next && onChange(next),
  })
  const atEnd = offset !== null && (offset > 0 ? !previous : !next)
  const shift = (offset ?? 0) * (atEnd ? END_RESISTANCE : 1)
  const slides = [
    {
      id: previous,
      position: -1,
    },
    {
      id: templateId,
      position: 0,
    },
    {
      id: next,
      position: 1,
    },
  ]

  return (
    <div
      className={clsx('relative size-full overflow-hidden', !locked && 'touch-pan-y select-none')}
      {...handlers}
    >
      {slides.map(({ id, position }) => id && (
        <div
          key={id}
          data-slide={position}
          aria-hidden={position !== 0}
          className={clsx('absolute inset-0 px-4', offset === null && 'transition-transform duration-250 ease-out motion-reduce:transition-none', locked && position !== 0 && 'invisible')}
          style={{ transform: `translateX(calc(${position * 100}% + ${shift}px))` }}
        >
          <PreviewBox size={getWallTemplateSize(id)}>
            {position === 0 ? live : renderNeighbour(id)}
          </PreviewBox>
        </div>
      ))}
    </div>
  )
}
