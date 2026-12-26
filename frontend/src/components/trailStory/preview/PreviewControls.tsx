'use client'

import { ActionIcon, Tooltip } from '@mantine/core'
import { IconMaximize, IconMinimize, IconMinus, IconPlus } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import { useCompassDrag } from '@/hooks/trailStory/useCompassDrag'
import type { OrientationListener } from '@/lib/trailStory/playerController'
import { CompassIcon } from './CompassIcon'
import classes from './PreviewControls.module.scss'

const SIZE_CLASS = 'h-11! w-11! lg:h-8.5! lg:w-8.5!'
const TOOLTIP_PROPS = {
  position: 'left',
  openDelay: 750,
  // Stays visible when the preview is fullscreen.
  withinPortal: false,
} as const

interface Props {
  className?: string;
  /** Zoom and compass only; fullscreen is always available. */
  disabled: boolean;
  /** Turns the compass with the map. */
  subscribeOrientation: (listener: OrientationListener) => () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetNorth: () => void;
  /** The compass was dragged. */
  onTurn: (bearingDeltaDeg: number, pitchDeltaDeg: number) => void;
  isFullscreen: boolean;
  /** Absent where the browser has no fullscreen mode. */
  onToggleFullscreen?: () => void;
}

export function PreviewControls({
  className, disabled, subscribeOrientation, onZoomIn, onZoomOut, onResetNorth, onTurn, isFullscreen, onToggleFullscreen,
}: Props) {
  const t = useTranslations('trail-story.preview')
  const compassRef = useRef<HTMLSpanElement>(null)
  const compassHandlers = useCompassDrag(onTurn, onResetNorth)

  // Written straight to the element: the camera moves every frame while playing.
  useEffect(() => {
    const element = compassRef.current
    if (!element) {
      return
    }
    element.style.transform = ''
    return subscribeOrientation((bearingDeg, pitchDeg) => {
      const scale = 1 / Math.sqrt(Math.cos(pitchDeg * Math.PI / 180))
      element.style.transform = `scale(${scale}) rotateX(${pitchDeg}deg) rotateZ(${-bearingDeg}deg)`
    })
  }, [subscribeOrientation])

  const controls = [
    {
      label: t('zoomIn'),
      icon: (
        <IconPlus
          aria-hidden
          size={20}
        />
      ),
      handlers: { onClick: onZoomIn },
    },
    {
      label: t('zoomOut'),
      icon: (
        <IconMinus
          aria-hidden
          size={20}
        />
      ),
      handlers: { onClick: onZoomOut },
    },
    {
      label: t('resetNorth'),
      icon: (
        <span
          ref={compassRef}
          data-testid="compass"
          className="flex"
        >
          <CompassIcon />
        </span>
      ),
      className: 'touch-none!',
      handlers: compassHandlers,
    },
  ]
  const fullscreenLabel = t(isFullscreen ? 'exitFullscreen' : 'fullscreen')
  const FullscreenIcon = isFullscreen ? IconMinimize : IconMaximize

  return (
    <div
      role="group"
      aria-label={t('controlsLabel')}
      className={clsx('flex flex-col gap-2.5', className)}
    >
      <div className={classes.group}>
        {controls.map(({ label, icon, className: extraClass, handlers }) => (
          <Tooltip
            key={label}
            label={label}
            {...TOOLTIP_PROPS}
          >
            <ActionIcon
              variant="default"
              className={clsx(SIZE_CLASS, classes.button, extraClass)}
              disabled={disabled}
              aria-label={label}
              {...handlers}
            >
              {icon}
            </ActionIcon>
          </Tooltip>
        ))}
      </div>
      {onToggleFullscreen && (
        <Tooltip
          label={fullscreenLabel}
          {...TOOLTIP_PROPS}
        >
          <ActionIcon
            variant="default"
            // As wide as the group above, whose border is outside its buttons.
            className="h-11! w-11.5! lg:h-8.5! lg:w-9!"
            aria-label={fullscreenLabel}
            onClick={onToggleFullscreen}
          >
            <FullscreenIcon
              aria-hidden
              size={20}
            />
          </ActionIcon>
        </Tooltip>
      )}
    </div>
  )
}
