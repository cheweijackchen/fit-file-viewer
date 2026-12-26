'use client'

import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import { useCompassDrag } from '@/hooks/trailStory/useCompassDrag'
import type { OrientationListener } from '@/lib/trailStory/playerController'

const KEY_TURN_DEG = 5
/** Bearing and pitch steps of the arrow keys. */
const KEY_TURNS: Record<string, [number, number]> = {
  ArrowLeft: [-KEY_TURN_DEG, 0],
  ArrowRight: [KEY_TURN_DEG, 0],
  ArrowUp: [0, KEY_TURN_DEG],
  ArrowDown: [0, -KEY_TURN_DEG],
}

interface Props {
  className?: string;
  style?: React.CSSProperties;
  subscribeOrientation: (listener: OrientationListener) => () => void;
  onTurn: (bearingDeltaDeg: number, pitchDeltaDeg: number) => void;
}

/** A small ball over the map that turns and tilts the camera view being adjusted, like dragging the map. */
export function Trackball({ className, style, subscribeOrientation, onTurn }: Props) {
  const t = useTranslations('trail-story.cameraViews')
  const dialRef = useRef<SVGGElement>(null)
  const handlers = useCompassDrag(onTurn, () => {})

  useEffect(() => subscribeOrientation((bearingDeg, pitchDeg) => {
    const squash = Math.cos((pitchDeg * Math.PI) / 180)
    dialRef.current?.setAttribute('transform', `scale(1 ${squash}) rotate(${-bearingDeg})`)
  }), [subscribeOrientation])

  function handleKeyDown(event: React.KeyboardEvent) {
    const turn = KEY_TURNS[event.key]
    if (turn) {
      event.preventDefault()
      onTurn(...turn)
    }
  }

  return (
    <button
      type="button"
      aria-label={t('trackball')}
      className={clsx('h-13 w-13 cursor-grab touch-none rounded-full border-0 bg-transparent p-0 drop-shadow-md lg:h-22 lg:w-22', className)}
      style={style}
      onKeyDown={handleKeyDown}
      {...handlers}
    >
      <svg
        aria-hidden
        viewBox="-48 -48 96 96"
        className="block h-full w-full"
      >
        <circle
          r={45}
          className="fill-(--mantine-color-body) stroke-(--mantine-color-default-border)"
          strokeWidth={4}
        />
        <g ref={dialRef}>
          <circle
            r={32}
            className="fill-none stroke-(--mantine-color-dimmed)"
            strokeWidth={2}
          />
          <path
            d="M0-32V32M-32 0H32"
            className="stroke-(--mantine-color-dimmed)"
            strokeWidth={2}
          />
          <path
            d="M0-42 10-22H-10Z"
            className="fill-(--mantine-color-red-6)"
          />
        </g>
      </svg>
    </button>
  )
}
