'use client'

import { ActionIcon } from '@mantine/core'
import { IconMinus, IconNavigationNorth, IconPlus } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { ZOOM_STEP } from '@/hooks/trailStory/useFreeViewGestures'
import type { StageView } from '@/lib/shareVideo/types'
import { rotateView, type ViewLimits, zoomView } from '@/lib/trailStory/freeView'

interface Props {
  className?: string;
  disabled: boolean;
  limits: ViewLimits;
  onMove: (update: (view: StageView) => StageView) => void;
}

export function PreviewControls({ className, disabled, limits, onMove }: Props) {
  const t = useTranslations('trail-story.preview')
  const controls = [
    {
      label: t('zoomIn'),
      icon: IconPlus,
      update: (view: StageView) => zoomView(view, ZOOM_STEP, limits),
    },
    {
      label: t('zoomOut'),
      icon: IconMinus,
      update: (view: StageView) => zoomView(view, 1 / ZOOM_STEP, limits),
    },
    {
      label: t('resetNorth'),
      icon: IconNavigationNorth,
      update: (view: StageView) => rotateView(view, -view.bearingDeg),
    },
  ]

  return (
    <div
      role="group"
      aria-label={t('controlsLabel')}
      className={clsx('flex flex-col gap-2', className)}
    >
      {controls.map(({ label, icon: Icon, update }) => (
        <ActionIcon
          key={label}
          variant="default"
          className="h-11! w-11! shadow-sm lg:h-9! lg:w-9!"
          disabled={disabled}
          aria-label={label}
          title={label}
          onClick={() => onMove(update)}
        >
          <Icon
            aria-hidden
            size={20}
          />
        </ActionIcon>
      ))}
    </div>
  )
}
